---
name: Jobync
colors:
  surface: '#faf8ff'
  surface-dim: '#d2d9f4'
  surface-bright: '#faf8ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f3ff'
  surface-container: '#eaedff'
  surface-container-high: '#e2e7ff'
  surface-container-highest: '#dae2fd'
  on-surface: '#131b2e'
  on-surface-variant: '#434655'
  inverse-surface: '#283044'
  inverse-on-surface: '#eef0ff'
  outline: '#737686'
  outline-variant: '#c3c6d7'
  surface-tint: '#0053db'
  primary: '#004ac6'
  on-primary: '#ffffff'
  primary-container: '#2563eb'
  on-primary-container: '#eeefff'
  inverse-primary: '#b4c5ff'
  secondary: '#505f76'
  on-secondary: '#ffffff'
  secondary-container: '#d0e1fb'
  on-secondary-container: '#54647a'
  tertiary: '#005b7c'
  on-tertiary: '#ffffff'
  tertiary-container: '#00759f'
  on-tertiary-container: '#e1f2ff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dbe1ff'
  primary-fixed-dim: '#b4c5ff'
  on-primary-fixed: '#00174b'
  on-primary-fixed-variant: '#003ea8'
  secondary-fixed: '#d3e4fe'
  secondary-fixed-dim: '#b7c8e1'
  on-secondary-fixed: '#0b1c30'
  on-secondary-fixed-variant: '#38485d'
  tertiary-fixed: '#c4e7ff'
  tertiary-fixed-dim: '#7bd0ff'
  on-tertiary-fixed: '#001e2c'
  on-tertiary-fixed-variant: '#004c69'
  background: '#faf8ff'
  on-background: '#131b2e'
  surface-variant: '#dae2fd'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  title-lg:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '500'
    lineHeight: 28px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.05em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
  gutter: 16px
  margin-mobile: 16px
  margin-desktop: 32px
---

## Brand & Style
The design system is built for international professionals navigating the complexities of modern job hunting. The aesthetic is **Corporate Modern** with a strong influence from **Glassmorphism**, aiming to evoke feelings of efficiency, precision, and institutional trust. 

The interface prioritizes a high-signal, low-noise environment. It utilizes a clean white foundation to reduce cognitive load while employing subtle glass effects and translucent layers to handle complex AI-driven data overlays. The visual language feels "native" to premium mobile operating systems, ensuring that users feel the product is as reliable as their primary productivity tools.

## Colors
The palette is rooted in a "Global Professional Blue," signaling reliability and technological sophistication.

- **Primary (#2563EB):** Used for action-oriented elements, progress indicators, and key brand touchpoints.
- **Background (#FFFFFF):** A pure white base to maximize readability and provide a "blank canvas" feel for career building.
- **Surface (#F8FAFC):** A cool-toned neutral used for card backgrounds and section grouping to create soft contrast against the white base.
- **Text (#0F172A):** A deep navy-black that ensures high accessibility and a premium editorial feel.
- **Accent/Secondary:** Soft slates and sky blues are used for secondary data visualization and "muted" UI states.

## Typography
The design system utilizes **Inter** exclusively to achieve a systematic, utilitarian aesthetic that remains highly legible at small sizes—critical for job descriptions and resume data.

Hierarchy is established through weight and tight letter-spacing on larger headings. For mobile, headline sizes are scaled down slightly to prevent awkward line breaks in narrow containers. Labels use a slightly increased letter-spacing and semi-bold weight to differentiate them from body copy in data-heavy views.

## Layout & Spacing
The system uses a **Fluid Grid** model based on an 8px square rhythm. 

- **Mobile:** 4-column grid with 16px margins and 16px gutters.
- **Tablet/Desktop:** 12-column grid with a max-width of 1280px. 
- **Rhythm:** Spacing follows a geometric scale (4, 8, 16, 24, 32, 48). 16px (`md`) is the standard padding for cards and containers, while 24px (`lg`) is used for vertical section separation.

## Elevation & Depth
Depth is achieved through a combination of **Tonal Layering** and **Glassmorphism**:

1.  **Level 0 (Base):** Pure #FFFFFF background.
2.  **Level 1 (Cards):** #F8FAFC surface with a subtle 1px border (#E2E8F0) and a soft, highly diffused shadow (0px 4px 20px rgba(15, 23, 42, 0.05)).
3.  **Level 2 (Overlays/Modals):** Glassmorphism effect—semi-transparent white (#FFFFFFCC) with a 12px backdrop-blur and a crisp 1px highlight border to simulate a physical glass pane.
4.  **Level 3 (Popovers):** Focused shadows with increased blur and slightly higher opacity to pull elements into the foreground.

## Shapes
The shape language is friendly yet structured. This design system uses the **Rounded** (0.5rem base) configuration.

- **Standard Elements:** Buttons and input fields use 0.5rem (8px).
- **Cards:** Content containers use `rounded-xl` (1.5rem / 24px) to create the distinctive "2xl" look requested, giving the UI a modern, high-tech app feel.
- **Interactive States:** Focus states should mirror the container's corner radius exactly.

## Components

- **Buttons:** Primary buttons are solid #2563EB with white text. Secondary buttons use a #F1F5F9 background with #0F172A text. All buttons have a height of 48px for mobile-first tap targets.
- **Cards:** Utilize the `rounded-xl` radius. Cards should have no harsh borders; instead, use a 1px #F1F5F9 stroke and the Level 1 shadow.
- **Input Fields:** Minimalist style with #F8FAFC fill and a 1px #E2E8F0 border. Upon focus, the border transitions to Primary Blue with a soft blue glow.
- **Chips/Badges:** Small, `pill-shaped` indicators for status (e.g., "Applied", "Interviewing"). Use low-saturation background tints of the status color with high-saturation text.
- **Glass Overlays:** For AI insights or "Quick View" job details, use the glassmorphic style with a blurred background to maintain context while focusing the user's attention.
- **Progress Bars:** Thin, 4px rounded bars using Primary Blue on a light gray track to show application completion or profile strength.