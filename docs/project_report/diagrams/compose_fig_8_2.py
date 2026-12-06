"""Compose the tall policy-comparison screenshot into a report-sized figure.

The web screenshot remains the source of truth. This layout places the CPU and
memory panels side by side and the Google any-resource panel below them, so the
complete tables and captions fit on one report page without clipping.
"""

from pathlib import Path

from PIL import Image, ImageOps


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "chapter_8_operations_and_reproducibility/figures/fig_8_2.png"
TARGETS = [
    ROOT / "latex/figures/fig_8_2_compact.png",
    ROOT / "chapter_8_operations_and_reproducibility/figures/fig_8_2_compact.png",
]


def main() -> None:
    image = Image.open(SOURCE).convert("RGB")
    # Boundaries preserve each complete panel: CPU, memory and any-resource
    # (gaps between the card borders of the 1251-px-wide capture of 5 Dec 2026).
    panels = [image.crop((0, 0, image.width, 967)),
              image.crop((0, 967, image.width, 1781)),
              image.crop((0, 1781, image.width, image.height))]
    panel_width = 700
    panels = [panel.resize((panel_width, round(panel.height * panel_width / panel.width)), Image.Resampling.LANCZOS)
              for panel in panels]
    gap = 18
    canvas = Image.new("RGB", (panel_width * 2 + gap, panels[0].height + gap + panels[2].height), "white")
    canvas.paste(panels[0], (0, 0))
    canvas.paste(panels[1], (panel_width + gap, 0))
    canvas.paste(panels[2], ((canvas.width - panel_width) // 2, panels[0].height + gap))
    canvas = ImageOps.expand(canvas, border=2, fill="#d7deea")
    for target in TARGETS:
        target.parent.mkdir(parents=True, exist_ok=True)
        canvas.save(target, optimize=True)


if __name__ == "__main__":
    main()
