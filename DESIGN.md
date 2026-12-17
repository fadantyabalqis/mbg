---
version: "alpha"
name: "Flat Design — Coolors Coastal Indigo"
description: "Flat, 2D interface with solid color planes, clean lines, simple geometric shapes, and typography-focused hierarchy using Coolors palette BEE9E8-62B6CB-1B4965-CAE9FF-5FA8D3."
colors:
  primary: "#1B4965"
  secondary: "#35607A"
  tertiary: "#5FA8D3"
  accent: "#62B6CB"
  mint: "#BEE9E8"
  canvas: "#CAE9FF"
  neutral: "#FFFFFF"
typography:
  h1:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    fontSize: 2.25rem
    fontWeight: 700
  body-md:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    fontSize: 1rem
    fontWeight: 400
  label-caps:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    fontSize: 0.75rem
    fontWeight: 500
rounded:
  sm: 2px
  md: 4px
  lg: 8px
---

## Applied Flat Design Architecture (SiMBG — Coolors Palette)
- **2D Solid Color Planes:** `#CAE9FF` airy sky canvas, `#FFFFFF` crisp card planes, `#BEE9E8` mint-aqua verified surfaces, `#62B6CB` and `#5FA8D3` coastal cyan/cerulean borders and accents, `#1B4965` deep indigo primary ink and buttons (`9.1:1` contrast with `#FFFFFF` text), and `#35607A` muted indigo copy (`6.6:1` on `#FFFFFF`).
- **Semantic States (Icon + Text + Color):** Verified/photo-ready status (`#1B4965` on `#BEE9E8` with `#62B6CB` border), incident/allergen actions (`#C92A2A` / `#9E1C1C` on `#FDECEC`), and moderation review states (`#9A4B00` on `#FEF4E6`).
- **Typography & Geometry:** System UI stack for headings and body (`max-w-[72ch]`), `JetBrains Mono` with `tabular-nums` for metrics and ticket codes, `0px` sharp corners on cards and buttons (`2px`–`4px` on inputs/tiles), `1280px` centered grid container, `150ms–200ms` ease-out transitions, and `z-index` tiers `0 / 100 / 200 / 300 / 500`.
