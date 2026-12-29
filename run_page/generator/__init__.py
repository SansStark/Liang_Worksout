import datetime
import os
import sys

import arrow
import stravalib
from config import BALL_SPORTS, MAPPING_TYPE, run_map
from gpxtrackposter import track_loader
from sqlalchemy import func, or_

from polyline_processor import filter_out
from strava_streams import (
    enhanced_polyline_for_activity,
    points_per_100km_for_activity,
    prefer_denser_polyline,
    route_has_sufficient_density,
    should_use_streams,
)

from .db import (
    Activity,
    StravaSyncState,
    init_db,
    normalize_activity_type,
    update_or_create_activity,
)

from synced_data_file_logger import save_synced_data_file_list
from strava_credentials import persist_refresh_token

IGNORE_BEFORE_SAVING = os.getenv("IGNORE_BEFORE_SAVING", "").lower() in {
    "1",
    "true",
    "yes",
    "on",
}
# stravalib 0.10 only deserializes keys declared on the Activity class.
LEGACY_SPORT_TYPE = not hasattr(stravalib.model.Activity, "sport_type")
if LEGACY_SPORT_TYPE:
    stravalib.model.Activity.sport_type = None

STRAVA_STREAM_RESOLUTION = os.getenv("STRAVA_STREAM_RESOLUTION")


def _activity_polyline(activity):
    return activity.map and activity.map.summary_polyline or ""


def newest_activities_first(activities):
    """Strava may return an after-filtered list oldest first; sort before details."""
    collected = []
    listing_error = None
    try:
        collected.extend(activities)
    except Exception as error:
        # Keep summaries fetched before a pagination failure, then report it.
        listing_error = error
    yield from sorted(
        collected,
        key=lambda activity: arrow.get(activity.start_date).float_timestamp,
        reverse=True,
    )
    if listing_error is not None:
        raise listing_error


def _set_activity_polyline(activity, polyline_str):
    if not polyline_str:
        return
    if activity.map:
        try:
            activity.map.summary_polyline = polyline_str
        except AttributeError:
            activity.map = run_map(polyline_str)
    else:
        activity.map = run_map(polyline_str)


class Generator:
    def __init__(self, db_path):
        self.client = stravalib.Client()
        self.session = init_db(db_path)

        self.client_id = ""
        self.client_secret = ""
        self.refresh_token = ""
        self.only_run = False

    def set_strava_config(self, client_id, client_secret, refresh_token):
        self.client_id = client_id
        self.client_secret = client_secret
        self.refresh_token = refresh_token

    def check_access(self):
        response = self.client.refresh_access_token(
            client_id=self.client_id,
            client_secret=self.client_secret,
            refresh_token=self.refresh_token,
        )
        # Update the authdata object
        self.access_token = response["access_token"]
        self.refresh_token = response["refresh_token"]

        self.client.access_token = response["access_token"]
        expected_athlete = os.getenv("STRAVA_ATHLETE_ID")
        if expected_athlete:
            athlete = self.client.get_athlete()
            if str(athlete.id) != expected_athlete:
                raise RuntimeError("Strava athlete does not match STRAVA_ATHLETE_ID.")
        persist_refresh_token(self.client_id, self.refresh_token)
        print("Access ok")

    def sync(
        self,
        force,
        after=None,
        recent_days=None,
        before=None,
        limit=None,
        enhance_routes=True,
        geocode=True,
        verify_recent_titles=False,
    ):
        """
        Sync activities means sync from strava
        TODO, better name later
        """
        self.check_access()

        print("Start syncing")
        if force:
            filters = {"before": datetime.datetime.now(datetime.timezone.utc)}
        elif before is not None:
            boundary = arrow.get(before).datetime
            filters = {"before": boundary}
            if recent_days:
                filters["after"] = boundary - datetime.timedelta(days=recent_days)
        elif after is not None:
            filters = {"after": after}
        else:
            last_activity = (
                self.session.query(func.max(Activity.start_date))
                .filter(Activity.source == "strava")
                .scalar()
            )
            cutoff = arrow.utcnow().shift(days=-recent_days) if recent_days else None
            if last_activity:
                last_activity_date = arrow.get(last_activity)
                last_activity_date = last_activity_date.shift(days=-7)
                if cutoff and last_activity_date < cutoff:
                    last_activity_date = cutoff
                filters = {"after": last_activity_date.datetime}
            elif cutoff:
                filters = {"after": cutoff.datetime}
            else:
                filters = {"before": datetime.datetime.now(datetime.timezone.utc)}

        pending_sync = None
        if recent_days and not force and before is None and after is None:
            # A partial first import must not advance the next run's lower bound.
            key = f"recent:{recent_days}:only_run:{int(self.only_run)}"
            pending_sync = self.session.get(StravaSyncState, key)
            if pending_sync is not None:
                filters["after"] = max(
                    cutoff,
                    min(arrow.get(pending_sync.after), arrow.get(filters["after"])),
                ).datetime
            else:
                pending_sync = StravaSyncState(
                    key=key, after=arrow.get(filters["after"]).isoformat()
                )
                self.session.add(pending_sync)
                self.session.commit()

        if limit is not None:
            filters["limit"] = limit
        processed_count = 0
        renamed_count = 0
        title_checks = 3 if verify_recent_titles else 0
        title_cutoff = arrow.utcnow().shift(hours=-24)
        for activity in newest_activities_first(self.client.get_activities(**filters)):
            strava_activity_type = (
                getattr(activity, "sport_type", None) or activity.type
            )
            activity_type = normalize_activity_type(strava_activity_type)
            # Preserve specific sports even when the legacy type is Workout.
            if (
                LEGACY_SPORT_TYPE
                and isinstance(activity, stravalib.model.Activity)
                and activity_type != "Trail Run"
                and activity_type not in BALL_SPORTS
            ):
                strava_activity_type = activity.type
                activity_type = normalize_activity_type(strava_activity_type)
            if self.only_run and activity_type not in {"Run", "Trail Run"}:
                continue
            if title_checks and arrow.get(activity.start_date) >= title_cutoff:
                title_checks -= 1
                try:
                    detail = self.client.get_activity(int(activity.id))
                    title = (detail.name or "").strip()
                    if title:
                        activity.name = title
                except Exception as error:
                    # Keep the list response usable if detail requests are limited.
                    title_checks = 0
                    print(f"Title check deferred ({type(error).__name__}).")
            incoming_polyline = _activity_polyline(activity)
            existing_activity = (
                self.session.query(Activity).filter_by(run_id=int(activity.id)).first()
            )
            existing_polyline = (
                existing_activity.summary_polyline if existing_activity else ""
            )
            if not enhance_routes:
                _set_activity_polyline(
                    activity,
                    prefer_denser_polyline(existing_polyline, incoming_polyline),
                )
            reused_existing_polyline = False
            needs_stream = activity.distance and should_use_streams(
                activity.distance,
                activity_type=activity_type,
                summary_polyline=incoming_polyline,
            )
            if needs_stream and enhance_routes:
                if not force and route_has_sufficient_density(
                    activity.distance, existing_polyline, activity_type
                ):
                    _set_activity_polyline(activity, existing_polyline)
                    reused_existing_polyline = True
                    print(f"\nReused detailed Strava route {activity.id}")
                else:
                    try:
                        enhanced_polyline, stream_points, simplified_points = (
                            enhanced_polyline_for_activity(
                                self.client,
                                activity,
                                resolution=STRAVA_STREAM_RESOLUTION,
                                points_per_100km=points_per_100km_for_activity(
                                    activity_type
                                ),
                            )
                        )
                        if enhanced_polyline:
                            _set_activity_polyline(activity, enhanced_polyline)
                            print(
                                f"\nEnhanced Strava route {activity.id}: "
                                f"{stream_points} stream points -> "
                                f"{simplified_points} stored points"
                            )
                        else:
                            fallback_polyline = prefer_denser_polyline(
                                existing_polyline, incoming_polyline
                            )
                            _set_activity_polyline(activity, fallback_polyline)
                            reused_existing_polyline = (
                                fallback_polyline == existing_polyline
                                and bool(existing_polyline)
                            )
                            print(
                                f"\nNo Strava route stream returned for {activity.id}"
                            )
                    except Exception as e:
                        fallback_polyline = prefer_denser_polyline(
                            existing_polyline, incoming_polyline
                        )
                        _set_activity_polyline(activity, fallback_polyline)
                        reused_existing_polyline = (
                            fallback_polyline == existing_polyline
                            and bool(existing_polyline)
                        )
                        print(f"\nCould not enhance Strava route {activity.id}: {e}")
            if IGNORE_BEFORE_SAVING and not reused_existing_polyline:
                if activity.map and activity.map.summary_polyline:
                    activity.map.summary_polyline = filter_out(
                        activity.map.summary_polyline
                    )
            activity.source = "strava"
            #  strava use total_elevation_gain as elevation_gain
            activity.elevation_gain = activity.total_elevation_gain
            activity.subtype = strava_activity_type
            activity.type = activity_type
            created, renamed = update_or_create_activity(
                self.session, activity, reverse_geocode=geocode
            )
            # Keep newest-first progress if a later API request reaches its limit.
            self.session.commit()
            processed_count += 1
            if created:
                sys.stdout.write("+")
            else:
                sys.stdout.write(".")
            if renamed:
                renamed_count += 1
            sys.stdout.flush()
        if pending_sync is not None:
            self.session.delete(pending_sync)
        self.session.commit()
        if renamed_count:
            print(f"\nAligned {renamed_count} activity title(s) from Strava.")
        return processed_count

    def sync_from_data_dir(self, data_dir, file_suffix="gpx", activity_title_dict={}):
        loader = track_loader.TrackLoader()
        tracks = loader.load_tracks(
            data_dir, file_suffix=file_suffix, activity_title_dict=activity_title_dict
        )
        print(f"load {len(tracks)} tracks")
        if not tracks:
            print("No tracks found.")
            return

        synced_files = []

        for t in tracks:
            created, _ = update_or_create_activity(self.session, t.to_namedtuple())
            if created:
                sys.stdout.write("+")
            else:
                sys.stdout.write(".")
            synced_files.extend(t.file_names)
            sys.stdout.flush()

        save_synced_data_file_list(synced_files)

        self.session.commit()

    def sync_from_kml_track(self, track):
        created, _ = update_or_create_activity(self.session, track.to_namedtuple())
        if created:
            sys.stdout.write("+")
        else:
            sys.stdout.write(".")
        sys.stdout.flush()

        self.session.commit()

    def sync_from_app(self, app_tracks):
        if not app_tracks:
            print("No tracks found.")
            return
        print("Syncing tracks '+' means new track '.' means update tracks")
        synced_files = []
        for t in app_tracks:
            created, _ = update_or_create_activity(self.session, t)
            if created:
                sys.stdout.write("+")
            else:
                sys.stdout.write(".")
            if "file_names" in t:
                synced_files.extend(t.file_names)
            sys.stdout.flush()

        self.session.commit()

    def load(self):
        # if sub_type is not in the db, just add an empty string to it
        query = self.session.query(Activity).filter(Activity.distance > 0.1)
        if self.only_run:
            query = query.filter(Activity.type.in_(["Run", "Trail Run"]))

        activities = query.order_by(Activity.start_date_local)
        activity_list = []

        streak = 0
        last_date = None
        for activity in activities:
            # Determine running streak.
            date = datetime.datetime.strptime(
                activity.start_date_local, "%Y-%m-%d %H:%M:%S"  # type: ignore
            ).date()
            if last_date is None:
                streak = 1
            elif date == last_date:
                pass
            elif date == last_date + datetime.timedelta(days=1):
                streak += 1
            else:
                assert date > last_date
                streak = 1
            activity.streak = streak  # type: ignore
            last_date = date
            if not IGNORE_BEFORE_SAVING:
                activity.summary_polyline = filter_out(activity.summary_polyline)  # type: ignore
            activity_list.append(activity.to_dict())

        return activity_list

    def loadForMapping(self):
        activities = (
            self.session.query(Activity)
            .filter(or_(Activity.type.in_(MAPPING_TYPE), Activity.source == "strava"))
            .order_by(Activity.start_date_local)
        )
        activity_list = []

        streak = 0
        last_date = None
        for activity in activities:
            # Determine running streak.
            # if activity.type == "Run" or activity.type == "Walk":
            date = datetime.datetime.strptime(
                activity.start_date_local, "%Y-%m-%d %H:%M:%S"
            ).date()
            if last_date is None:
                streak = 1
            elif date == last_date:
                pass
            elif date == last_date + datetime.timedelta(days=1):
                streak += 1
            else:
                assert date > last_date
                streak = 1
            activity.streak = streak
            last_date = date
            activity_list.append(activity.to_dict())

        return activity_list

    def get_old_tracks_ids(self):
        try:
            activities = self.session.query(Activity).all()
            return [str(a.run_id) for a in activities]
        except Exception as e:
            # pass the error
            print(f"something wrong with {str(e)}")
            return []

    def get_old_tracks_dates(self):
        try:
            activities = (
                self.session.query(Activity)
                .order_by(Activity.start_date_local.desc())
                .all()
            )
            return [str(a.start_date_local) for a in activities]
        except Exception as e:
            # pass the error
            print(f"something wrong with {str(e)}")
            return []
