"""texturas repetibles por superficie: normal y desgaste (rojo: tono, verde: rugosidad)."""
import sys
import cv2
import numpy as np
from PIL import Image

SIZE = 1024
OUT = sys.argv[1]


def noise(cells, seed, stretch=(1, 1)):
    """ruido suave que se repite sin costuras."""
    rows, cols = int(cells * stretch[1]), int(cells * stretch[0])
    grid = np.random.default_rng(seed).random((rows, cols)).astype(np.float32)
    grid = np.pad(grid, 3, mode='wrap')
    x = (np.arange(SIZE) + 0.5) / SIZE * cols + 2.5
    y = (np.arange(SIZE) + 0.5) / SIZE * rows + 2.5
    mx, my = np.meshgrid(x.astype(np.float32), y.astype(np.float32))
    return cv2.remap(grid, mx, my, cv2.INTER_CUBIC)


def fractal(cells, seed, octaves=5, stretch=(1, 1)):
    total = sum(noise(cells * 2 ** i, seed + i, stretch) * 0.5 ** i for i in range(octaves))
    return (total - total.min()) / (total.max() - total.min())


def step(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def scratches(count, seed, length=(40, 260), slope=0.35):
    rng = np.random.default_rng(seed)
    layer = np.zeros((SIZE, SIZE), np.float32)
    for _ in range(count):
        x, y = rng.integers(0, SIZE, 2)
        size, angle = rng.uniform(*length), rng.normal(0, slope)
        for dx in (-SIZE, 0, SIZE):
            for dy in (-SIZE, 0, SIZE):
                a = (int(x + dx), int(y + dy))
                cv2.line(layer, a, (int(a[0] + size * np.cos(angle)), int(a[1] + size * np.sin(angle))), float(rng.uniform(0.3, 1)), 1, cv2.LINE_AA)
    return layer


def save(name, height, strength, tone, rough):
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * strength
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * strength
    normal = np.dstack([-dx, dy, np.ones_like(dx)])
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    wear = np.dstack([np.clip(tone, 0, 1), np.clip(rough, 0, 1), np.zeros_like(tone)])
    for suffix, image, quality in (('normal', normal * 0.5 + 0.5, 88), ('wear', wear, 84)):
        Image.fromarray((image * 255).round().astype(np.uint8)).resize((512, 512) if name in ('fabric', 'plaster') else (SIZE, SIZE), Image.LANCZOS) \
            .save(f'{OUT}/{name}-{suffix}.webp', quality=quality, method=5)


def concrete():
    broad, fine = fractal(4, 1), fractal(48, 7, 4)
    pores = step(0.72, 0.8, noise(150, 20)) * step(0.45, 0.7, noise(12, 21))
    cracks = np.abs(fractal(5, 30, 6) - 0.5)
    crack = 1 - step(0.0, 0.009, cracks)
    stain = step(0.45, 0.75, fractal(6, 40, 5, (1, 0.5)))
    save('concrete', broad * 0.5 + fine * 0.28 - pores * 0.35 - crack * 0.5, 5,
         0.78 + 0.3 * (broad - 0.5) + 0.14 * (fine - 0.5) - 0.35 * crack - 0.2 * pores - 0.22 * stain, 0.86 - 0.3 * stain + 0.14 * (fine - 0.5))


def metal():
    broad, fine = fractal(5, 50), fractal(60, 57, 3, (0.35, 1))
    marks = np.clip(scratches(420, 3), 0, 1)
    chips = step(0.66, 0.72, fractal(9, 60, 6))
    streak = step(0.5, 0.85, fractal(10, 70, 4, (1, 0.12)))
    save('metal', fine * 0.10 - marks * 0.12 - chips * 0.22 + broad * 0.2, 5,
         0.76 + 0.26 * (broad - 0.5) + 0.3 * marks - 0.38 * chips - 0.22 * streak, 0.42 + 0.42 * (broad - 0.4) + 0.4 * chips - 0.18 * marks + 0.16 * streak)


def fabric():
    pile, swirl = fractal(130, 80, 3), fractal(7, 90, 4)
    save('fabric', pile * 0.7 + swirl * 0.8, 6, 0.62 + 0.42 * swirl + 0.4 * (pile - 0.5), 0.9 + 0 * pile)


def plaster():
    fine, broad = fractal(40, 100, 4), fractal(5, 110)
    save('plaster', fine * 0.35 + broad * 0.2, 3, 0.9 + 0.1 * (broad - 0.5) + 0.05 * (fine - 0.5), 0.82 + 0.1 * (fine - 0.5))


for build in (concrete, metal, fabric, plaster):
    build()
