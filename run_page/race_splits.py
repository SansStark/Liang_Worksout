"""Distance-based race splits from aligned Strava streams."""

from statistics import median

from strava_pace_preview import MAX_SAMPLE_GAP, finite_number


def elevation_profile(altitude, threshold=2):
    """Keep sustained climbs, ignoring reversals smaller than two metres."""
    if not altitude:
        return []
    heights = []
    for i, value in enumerate(altitude):
        window = altitude[i - 2 : i + 3]
        heights.append(
            median(window)
            if i >= 2 and len(window) == 5 and all(map(finite_number, window))
            else value
        )
    # Track each extreme until the opposite slope is confirmed. Keep the
    # original timestamps of changes rather than shifting gain to a later km.
    filtered = heights.copy()
    pivot = None
    direction = 0
    for i, value in enumerate(heights):
        if not finite_number(value):
            pivot, direction = None, 0
            continue
        if pivot is None:
            pivot = i
            continue
        delta = value - heights[pivot]
        if direction * delta >= 0 and direction:
            pivot = i
        elif abs(delta) >= threshold:
            direction = 1 if delta > 0 else -1
            for j in range(pivot + 1, i + 1):
                filtered[j] = (max if direction > 0 else min)(
                    filtered[j - 1], heights[j]
                )
            pivot = i
        else:
            filtered[i] = heights[pivot]
    return filtered


def race_splits(streams, elapsed):
    times = streams.get("time", {}).get("data", [])
    size = len(times)

    def aligned(key):
        values = streams.get(key, {}).get("data", [])
        return values if len(values) == size else []

    distances = aligned("distance")
    if size < 2 or not distances or not all(map(finite_number, distances)):
        return []
    moving = aligned("moving")
    heart = aligned("heartrate")
    heights = elevation_profile(aligned("altitude"))

    rows = []
    distance = active = weighted_hr = hr_time = up = down = 0
    has_height = False
    boundary = 1000

    def finish(end, stamp):
        nonlocal active, weighted_hr, hr_time, up, down, has_height
        rows.append(
            {
                "end": round(end, 2),
                "time": round(stamp, 3),
                "moving": round(active, 3) if moving else None,
                "heart": round(weighted_hr / hr_time, 3) if hr_time else None,
                "heart_seconds": round(hr_time, 3),
                "up": round(up, 3) if has_height else None,
                "down": round(down, 3) if has_height else None,
            }
        )
        active = weighted_hr = hr_time = up = down = 0
        has_height = False

    finish_distance = round(max(distances) - distances[0], 2)
    for i in range(1, size):
        end = max(distance, distances[i] - distances[0])
        duration = times[i] - times[i - 1]
        start_fraction = 0
        # Interpolate the crossing within the sample, including long intervals
        # spanning more than one km. A stop on a boundary belongs to the next km.
        while True:
            crossing = end >= boundary and boundary < finish_distance
            fraction = (boundary - distance) / (end - distance) if crossing else 1
            share = fraction - start_fraction
            seconds = duration * share
            if duration <= MAX_SAMPLE_GAP:
                if moving and moving[i - 1]:
                    active += seconds
                if heart and finite_number(heart[i - 1]) and heart[i - 1] > 0:
                    weighted_hr += seconds * heart[i - 1]
                    hr_time += seconds
            if heights and all(map(finite_number, heights[i - 1 : i + 1])):
                delta = (heights[i] - heights[i - 1]) * share
                up += max(0, delta)
                down += max(0, -delta)
                has_height = True
            if not crossing:
                break
            finish(boundary, times[i - 1] + duration * fraction)
            boundary += 1000
            start_fraction = fraction
            if fraction == 1:
                break
        distance = end
    if finish_distance > boundary - 1000:
        finish(finish_distance, elapsed)
    return rows
