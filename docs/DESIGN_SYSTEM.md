# Design System --- StudyTrack

## Product feel

Premium, calm, focused, editorial, and trustworthy. The product should
feel intentionally designed rather than like a generic generated admin
dashboard.

## Avoid

-   Excessive gradients.
-   Glassmorphism.
-   Decorative blobs and random illustrations.
-   Oversized rounded cards everywhere.
-   Too many dashboard KPIs with no meaning.
-   Fake or fabricated activity.
-   Charts that obscure rather than explain.
-   Loud colors competing with the timer and key actions.

## Visual direction

-   Warm off-white or deep charcoal foundations, selected consistently.
-   Restrained forest-green or similarly grounded accent.
-   Strong typography hierarchy with readable numerals.
-   Generous but efficient spacing.
-   Subtle dividers and restrained shadows.
-   Small, consistent corner radii.
-   Lucide icons used purposefully.
-   Clear data visualization with accessible labels and legends.

## Main pages

1.  Login / signup.
2.  Dashboard: today's focus time, daily goal, weekly activity, subject
    distribution, location distribution, recent sessions, current
    session.
3.  Session: subject, topic, location, start/pause/resume/end, timer,
    current state, pause rating prompt.
4.  Analytics: date range, focus totals, subject/location breakdown,
    rating distribution, trends, optional heatmap.
5.  History: searchable/filterable sessions, details and segment
    timeline.
6.  Settings: profile, timezone, daily goal, subjects and locations.

## Interaction requirements

-   Start, pause, resume, and end controls must have distinct states.
-   Confirm destructive actions.
-   Show loading and disabled states during requests.
-   Provide accessible dialogs and keyboard support.
-   Focus rating uses clear 1--5 labels; do not imply scientific
    measurement.
-   Distinguish focus time, break time, and session elapsed time
    visually and verbally.
-   Responsive layouts must work on narrow phones as well as desktop.

## Inspiration

Use 21st.dev as a source of component inspiration, not as a design
system to copy wholesale. Adapt components to StudyTrack's visual
language and verify accessibility, responsiveness, and maintainability.
