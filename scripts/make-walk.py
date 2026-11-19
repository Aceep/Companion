#!/usr/bin/env python3
"""Derive the walk from her right profile, so she keeps her eight tentacles.

The drawn walk grew a fifth front tentacle over most of its frames: walking,
she showed nine where the profile shows seven (the eighth is hidden). Here
every frame is the profile itself with its three front tentacles moved: they
lift in turn from back to front, reaching forward at the top, and her body
sinks a pixel as each one lands. A lifted tentacle tucks under her skirt
rather than covering its outline. The side and back tentacles are welded to
the body in the drawing and stay put. The left walk is the mirror of the right.

Usage: scripts/make-walk.py  (from anywhere; paths are relative to the repo)
"""
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
PROFILE = ASSETS / "reference" / "3_est_profil-droit.png"

FRAME_SIZE = (80, 80)
# Where the 64x64 profile sits in an 80x80 frame, as in the other animations.
PROFILE_OFFSET = (8, 8)

OUTLINES = {(1, 3, 5, 255), (6, 5, 5, 255), (0, 28, 60, 255), (40, 72, 100, 255)}
TRANSPARENT = (0, 0, 0, 0)
# Below this row the front tentacles stand apart; above it they join her skirt.
TENTACLE_TOP = 54

# A pixel inside each front tentacle, back to front.
TENTACLES = {"back": (26, 57), "front": (51, 57), "middle": (40, 60)}
# Pixels each tentacle is lifted by, frame by frame: a wave from back to front.
LIFT = {
    "back": [0, 2, 3, 2, 0, 0, 0, 0, 0],
    "middle": [0, 0, 0, 2, 3, 2, 0, 0, 0],
    "front": [0, 0, 0, 0, 0, 2, 3, 2, 0],
}
# How far forward a tentacle reaches for how high it is lifted.
REACH = {0: 0, 2: 1, 3: 2}
# The body sinks a pixel as each tentacle lands: weight, not a hop.
SINK = [1, 0, 0, 0, 1, 0, 1, 0, 1]
# Drawn last, on top of its neighbours.
DRAW_ORDER = ["back", "front", "middle"]


def load_profile() -> Image.Image:
    frame = Image.new("RGBA", FRAME_SIZE, TRANSPARENT)
    frame.paste(Image.open(PROFILE).convert("RGBA"), PROFILE_OFFSET)
    return frame


def tentacle_pixels(profile: Image.Image, seed: tuple[int, int]) -> dict[tuple[int, int], tuple[int, int, int, int]]:
    """The tentacle around `seed` below TENTACLE_TOP, with its own outline."""
    pixels = profile.load()
    inside = {seed}
    pending = [seed]
    while pending:
        x, y = pending.pop()
        for neighbour in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if neighbour in inside or neighbour[1] < TENTACLE_TOP:
                continue
            colour = pixels[neighbour]
            if colour[3] == 0 or colour in OUTLINES:
                continue
            inside.add(neighbour)
            pending.append(neighbour)
    # Shared outlines go to both neighbours, so each keeps its edge when the other lifts.
    outline = {
        (x + dx, y + dy)
        for x, y in inside
        for dx in (-1, 0, 1)
        for dy in (-1, 0, 1)
        if y + dy > TENTACLE_TOP and pixels[x + dx, y + dy] in OUTLINES
    }
    return {point: pixels[point] for point in inside | outline}


def walk_frames(profile: Image.Image) -> list[Image.Image]:
    tentacles = {name: tentacle_pixels(profile, seed) for name, seed in TENTACLES.items()}
    assert sum(len(pixels) for pixels in tentacles.values()) < 400, "a tentacle leaked into the body; the profile changed"
    body = profile.copy()
    body_pixels = body.load()
    for pixels in tentacles.values():
        for point in pixels:
            body_pixels[point] = TRANSPARENT

    frames = []
    for index, sink in enumerate(SINK):
        frame = Image.new("RGBA", FRAME_SIZE, TRANSPARENT)
        frame_pixels = frame.load()
        for name in DRAW_ORDER:
            lift = LIFT[name][index]
            reach = REACH[lift]
            for (x, y), colour in tentacles[name].items():
                frame_pixels[x + reach, y - lift] = colour
        frame.alpha_composite(body, (0, sink))
        frames.append(frame)
    return frames


def write_animation(name: str, frames: list[Image.Image]) -> None:
    folder = ASSETS / name
    folder.mkdir(exist_ok=True)
    for index, frame in enumerate(frames):
        frame.save(folder / f"{name}_{index:02d}.png")
    sheet = Image.new("RGBA", (FRAME_SIZE[0] * len(frames), FRAME_SIZE[1]), TRANSPARENT)
    for index, frame in enumerate(frames):
        sheet.paste(frame, (index * FRAME_SIZE[0], 0))
    sheet.save(folder / f"{name}_planche.png")


def main() -> None:
    frames = walk_frames(load_profile())
    write_animation("marche_droite", frames)
    write_animation("marche_gauche", [ImageOps.mirror(frame) for frame in frames])
    print("wrote assets/marche_droite and assets/marche_gauche")


if __name__ == "__main__":
    main()
