# FaceAttend – Application Documentation

**FaceAttend** is a **facial biometric attendance system** for educational institutions. Teachers log in, use the device camera to capture a student’s face, and the app simulates face matching to mark attendance. This document describes the application, its structure, and each component in detail.

---

## Table of Contents

1. [Application Overview](#1-application-overview)
2. [API Integration (Mashmari)](#2-api-integration-mashmari)
3. [Tech Stack](#3-tech-stack)
4. [Project Structure](#4-project-structure)
5. [Getting Started](#5-getting-started)
6. [Application Flow](#5-application-flow)
7. [Component Documentation](#6-component-documentation)
8. [Data Flow & Integration Points](#7-data-flow--integration-points)
9. [Extending the Application](#8-extending-the-application)
10. [UI Folder (components/ui)](#9-ui-folder-componentsui)
11. [Development Roadmap](#10-development-roadmap)

---

## 1. Application Overview

### Purpose

- **Teacher login**: Secure (simulated) sign-in so only authorized staff access the dashboard.
- **Camera capture**: Live camera feed; teacher clicks “Mark Attendance” to capture a face image.
- **Face matching (simulated)**: The app simulates a 2-second “matching” delay, then shows either a random “match” (student name/ID) or “no match.”
- **Result display**: Clear status (idle, processing, match, no match) and, on match, student name and ID with an “Attendance Marked” message.

### User Flow

1. Open the app → **Login** screen.
2. Enter username (any) and password **`demo123`** → **Dashboard**.
3. Allow camera access → see live feed and **Mark Attendance** / **Refresh**.
4. Click **Mark Attendance** → status “Processing...” → after ~2 s, **Match** (name + ID) or **No match**.
5. Click **Refresh** to reset and capture again; **Logout** returns to login.

---

## 2. API Integration (Mashmari)

The app integrates with the **Mashmari Attendance Monitoring API** for:

- **Login** – `POST /auth/login` with AWS Cognito credentials
- **Mark attendance** – `POST /mam/create` when a face is captured (match or no-match)
- **Enroll student** – `POST /api/mamSchoolStudent/createStudentWithImage` (multipart)
- **Schools** – `GET /api/mamschool/get` for school/class selection

### Configuration

Create `.env` from `.env.example` and set the API base URL:

```
VITE_API_URL=http://localhost:3000
```

### Flow

1. **Login** – Uses Cognito; stores `idToken` for Bearer auth on protected routes.
2. **School selection** – On dashboard load, fetches schools. Select one to record attendance.
3. **Attendance** – On capture, calls `/mam/create` with `API_User_ID`, match result, timestamps, etc.
4. **Enrollment** – Captures face image, uploads via `createStudentWithImage`, then adds descriptor to local roster for matching.

### CORS

The API must allow the frontend origin (e.g. `http://localhost:5173` for Vite dev).

---

## 3. Tech Stack

| Layer        | Technology |
|-------------|------------|
| Framework   | React 19 + TypeScript |
| Build       | Vite 5 |
| Styling     | Tailwind CSS 4, PostCSS, tw-animate-css |
| UI primitives | Radix UI (dialogs, buttons, cards, etc.) |
| Icons       | Lucide React |
| Fonts       | Inter, Montserrat (Google Fonts) |
| Theme       | next-themes (optional dark/light) |
| Face detection | @vladmandic/face-api (TinyFaceDetector), models from CDN |

Path alias: `@/` → project root (e.g. `@/components/...`).

---

## 3. Project Structure

```
facial-monitoring-attendence/
├── index.html              # HTML shell, fonts, root div, script to main.tsx
├── src/
│   ├── main.tsx            # React entry: createRoot, renders App
│   ├── App.tsx             # Root component: login state, LoginForm vs Dashboard
│   ├── globals.css          # Tailwind + theme CSS variables
│   └── vite-env.d.ts       # Vite client types
├── components/
│   ├── attendance-dashboard.tsx   # Dashboard layout, capture + result panels
│   ├── login-form.tsx              # Login UI and validation
│   ├── dashboard-header.tsx        # Header with logo, time, user, logout
│   ├── camera-capture.tsx          # Camera stream, capture, status ring
│   ├── match-result.tsx            # Recognition result card (idle/fetching/match/no-match)
│   ├── logo.tsx                    # FaceAttend logo
│   ├── theme-provider.tsx          # Optional theme wrapper (next-themes)
│   └── ui/                         # Reusable UI primitives (see §9)
├── lib/
│   ├── utils.ts                    # cn() – class name merger (clsx + tailwind-merge)
│   └── faceDetection.ts            # face-api.js: load models, detect faces, draw boxes
├── app/                     # Legacy Next.js (can be removed)
├── public/                  # Static assets (favicons, etc.)
├── vite.config.ts
├── tsconfig.json
├── package.json
└── DOCUMENTATION.md         # This file
```

---

## 4. Getting Started

### Prerequisites

- Node.js 18+ (20+ recommended)
- npm or yarn

### Commands

```bash
# Install dependencies
npm install

# Development server (default: http://localhost:5173)
npm run dev

# Production build
npm run build

# Preview production build
npm run preview

# Lint
npm run lint
```

### Demo Login

- **Password**: `demo123` (any non-empty username).

---

## 5. Application Flow

```
index.html
    └── <script type="module" src="/src/main.tsx">
            └── main.tsx
                    └── createRoot(#root).render(<StrictMode><App /></StrictMode>)
                            └── App.tsx
                                    ├── user === null  → <LoginForm onLogin={setUser} />
                                    └── user !== null  → <AttendanceDashboard username={user} onLogout={...} />
                                                            ├── DashboardHeader
                                                            ├── CameraCapture
                                                            └── MatchResult
```

- **App** holds the only “auth” state: `user` (string | null). No user → login screen; with user → dashboard.
- **AttendanceDashboard** holds capture state: `status`, `matchedName`, `matchedId`. It passes `status` and handlers to **CameraCapture** and props to **MatchResult**.

---

## 6. Component Documentation

Below, each component is described with: **purpose**, **props**, **state**, **functions (and when they are called)**, and **what the user sees**.

---

### 6.1 `src/main.tsx`

**Purpose:** Application entry point. Mounts the React app into `#root` and loads global styles.

**What it does:**

- Imports `StrictMode`, `createRoot` from `react` / `react-dom/client`.
- Imports `App` and `./globals.css`.
- Calls `createRoot(document.getElementById("root")!)` and `.render()` with `<StrictMode><App /></StrictMode>`.

**Functions / calls:**

- `createRoot(domNode)` – creates the React 18+ root.
- `.render(reactElement)` – renders the app (once).

**No props or state.** Not a “feature” component; pure bootstrap.

---

### 6.2 `src/App.tsx`

**Purpose:** Root UI component. Decides whether to show the **login screen** or the **attendance dashboard** based on login state.

**Props:** None.

**State:**

| State     | Type           | Meaning                          |
|----------|----------------|-----------------------------------|
| `user`   | `string \| null` | Logged-in username; `null` = not logged in |

**Functions / behavior:**

- **`setUser` (from `useState`)**
  - **When called:** From `LoginForm` via `onLogin(username)` when login succeeds.
  - **Purpose:** Sets `user` to the username so `App` switches to the dashboard.

- **`() => setUser(null)`**
  - **When called:** From `AttendanceDashboard` when the user clicks **Logout** (`onLogout`).
  - **Purpose:** Clears `user` so `App` shows the login screen again.

**Rendering logic:**

- If `!user` → render `<LoginForm onLogin={setUser} />`.
- Else → render `<AttendanceDashboard username={user} onLogout={() => setUser(null)} />`.

So: **App’s only job is to hold `user` and switch between Login and Dashboard.**

---

### 6.3 `components/login-form.tsx` – LoginForm

**Purpose:** Renders the teacher login screen: logo, subtitle, username/password fields, validation, and sign-in. On success, calls `onLogin(username)` so the parent can switch to the dashboard.

**Props:**

| Prop      | Type                      | Description                          |
|-----------|---------------------------|--------------------------------------|
| `onLogin` | `(username: string) => void` | Called with the username on success |

**State:**

| State       | Type      | Meaning                                  |
|------------|-----------|------------------------------------------|
| `username` | `string`  | Value of the username input              |
| `password` | `string`  | Value of the password input              |
| `error`    | `string`  | Validation or auth error message         |
| `isLoading`| `boolean` | True while “signing in” (simulated 800 ms) |

**Functions:**

- **`handleSubmit(e: React.FormEvent)`**
  - **When called:** On form submit (Sign In button or Enter in the form).
  - **Purpose:** Validates inputs, then runs simulated login.
  - **Steps:**
    1. `e.preventDefault()` – stop full page reload.
    2. `setError("")` – clear previous error.
    3. If username or password is empty/whitespace → `setError("Please enter both username and password.")` and return.
    4. `setIsLoading(true)`.
    5. `setTimeout(..., 800)`:
       - If `password === "demo123"` → `onLogin(username)` (parent sets user and shows dashboard).
       - Else → `setError("Invalid credentials. Try password: demo123")`, `setIsLoading(false)`.

**UI:** Centered layout; Logo + “Biometric Attendance System”; Card with “Teacher Login”, username/password inputs (with User/Lock icons), error text (if any), and Sign In button (disabled when `isLoading`, shows “Signing in...”).

---

### 6.4 `components/attendance-dashboard.tsx` – AttendanceDashboard

**Purpose:** Main dashboard after login. Composes header, camera capture area, and recognition result panel. Owns all “capture” state and passes it (and handlers) to **CameraCapture** and **MatchResult**. Contains the **mock** face-matching logic (replace with real API later).

**Props:**

| Prop        | Type             | Description                    |
|-------------|------------------|--------------------------------|
| `username`  | `string`         | Logged-in user (for header)    |
| `onLogout`  | `() => void`     | Called when user clicks Logout |

**State:**

| State         | Type              | Meaning                                      |
|---------------|-------------------|----------------------------------------------|
| `status`      | `CaptureStatus`   | `"idle" \| "fetching" \| "match" \| "no-match"` |
| `matchedName` | `string \| null`  | Name of matched student (when status is match) |
| `matchedId`   | `string \| null`  | ID of matched student (when status is match)   |

**Constants:**

- **`MOCK_STUDENTS`** – Array of `{ name, id }`. Used only for the **simulated** match; replace with real API response.

**Functions:**

- **`handleCapture(_imageData: string)`**
  - **When called:** By **CameraCapture** when the user clicks “Mark Attendance” and a frame is captured; receives a base64 image data URL (currently unused in mock).
  - **Purpose:** Drive the “processing → match or no-match” flow.
  - **Steps:**
    1. `setStatus("fetching")`, `setMatchedName(null)`, `setMatchedId(null)`.
    2. After 2 s (`setTimeout`): `isMatch = Math.random() > 0.3`. If true: pick random student from `MOCK_STUDENTS`, set `matchedName`/`matchedId`, `setStatus("match")`. Else: `setStatus("no-match")`.

- **`handleRefresh()`**
  - **When called:** When the user clicks “Refresh” in **CameraCapture**.
  - **Purpose:** Reset to initial state for another capture.
  - **Steps:** `setStatus("idle")`, `setMatchedName(null)`, `setMatchedId(null)`.

**UI:** Full-height column; **DashboardHeader** at top; main content: side-by-side on desktop (camera section ~50% width, result panel max-width ~24rem), stacked on mobile. Sections are labeled for accessibility (e.g. “Camera capture area”, “Recognition result”).

---

### 6.5 `components/dashboard-header.tsx` – DashboardHeader

**Purpose:** Top bar of the dashboard: logo, title, current date/time, current user initial + name, and logout button. Keeps the clock updated every second.

**Props:**

| Prop       | Type         | Description              |
|------------|-------------|---------------------------|
| `username` | `string`    | Logged-in username        |
| `onLogout` | `() => void`| Called when Logout clicked |

**State:**

| State | Type     | Meaning        |
|-------|----------|----------------|
| `now` | `Date`   | Current time   |

**Functions / effects:**

- **`useEffect` (no deps)**
  - **When run:** Once on mount.
  - **Purpose:** Start a 1-second interval that updates the displayed time.
  - **Steps:** `setInterval(() => setNow(new Date()), 1000)`; cleanup returns `clearInterval(timer)`.

**UI:** Flex header; **Logo** on the left; center title “Biometric Attendance System” (hidden on small screens); right side: date (e.g. “Thursday, Feb 19, 2025”) and time (e.g. “12:34:56 pm”) via `date-fns` `format(now, "EEEE, MMM d, yyyy")` and `format(now, "hh:mm:ss a")`; avatar circle with first letter of `username`; username text; **Button** with LogOut icon that calls `onLogout`. Divider and some elements are hidden on small screens for responsive layout.

---

### 6.6 `components/camera-capture.tsx` – CameraCapture

**Purpose:** Requests camera access, shows live video, lets the user capture a single frame, and shows a status ring (idle/fetching/match/no-match). Does **not** perform face recognition; it only captures an image and notifies the parent via `onCapture(imageData)`.

**Props:**

| Prop         | Type                          | Description                                  |
|--------------|-------------------------------|----------------------------------------------|
| `status`     | `CaptureStatus`               | Current recognition status (from parent)     |
| `onCapture`  | `(imageData: string) => void` | Called with base64 JPEG when user captures   |
| `onRefresh`  | `() => void`                  | Called when user clicks Refresh              |

**Exported type:** `CaptureStatus = "idle" | "fetching" | "match" | "no-match"`.

**State:**

| State          | Type      | Meaning                                  |
|----------------|-----------|-------------------------------------------|
| `streamActive` | `boolean` | Camera stream attached to video element   |
| `cameraError`  | `string`  | Error message if camera access fails       |

**Refs:**

- `videoRef` – `<video>` element that displays the stream.
- `canvasRef` – Off-screen `<canvas>` used to draw the current video frame and export as JPEG.

**Constants:**

- **`STATUS_RING_COLORS`** – Border color for the video container per status (e.g. gray idle, amber fetching, green match, red no-match).
- **`STATUS_LABELS`** – Text shown next to the status dot (e.g. “Ready”, “Processing...”, “Match Found”, “No Match”).

**Functions / effects:**

- **`useEffect` (empty deps)**
  - **When run:** Once on mount.
  - **Purpose:** Request user media (camera) and attach to `videoRef`.
  - **Steps:**
    1. `navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 640, height: 640 } })`.
    2. On success: assign `stream` to `videoRef.current.srcObject`, `setStreamActive(true)`, `setCameraError("")`.
    3. On failure: `setCameraError("Unable to access camera. Please grant permission.")`.
    4. Cleanup: `stream.getTracks().forEach(track => track.stop())` to release the camera.

- **`captureImage()` (useCallback, deps: `[onCapture]`)**
  - **When called:** User clicks “Mark Attendance” (only runs if `videoRef.current` and `canvasRef.current` exist).
  - **Purpose:** Snapshot current video frame to canvas, encode as JPEG, pass to parent.
  - **Steps:**
    1. Compute square size `size = Math.min(video.videoWidth, video.videoHeight)`.
    2. Set `canvas.width` and `canvas.height` to `size`.
    3. Get 2D context; compute offsets to center the square region of the video.
    4. `ctx.drawImage(video, offsetX, offsetY, size, size, 0, 0, size, size)`.
    5. `imageData = canvas.toDataURL("image/jpeg", 0.8)`; then `onCapture(imageData)`.

**UI:** Status dot + label; video container with 4px border color by `status`; inside either error message (icon + `cameraError` text) or `<video ref={videoRef} autoPlay playsInline muted>`; when `status === "fetching"`, a semi-transparent pulse overlay; hidden canvas; two buttons: “Mark Attendance” (calls `captureImage`, disabled when `!streamActive` or `status === "fetching"`) and “Refresh” (calls `onRefresh`, disabled when `status === "fetching"`).

---

### 6.7 `components/match-result.tsx` – MatchResult

**Purpose:** Displays the current recognition result in a card: waiting, processing, match (name + ID + “Attendance Marked”), or no match. Purely presentational; all data comes from props.

**Props:**

| Prop          | Type            | Description                    |
|---------------|-----------------|--------------------------------|
| `status`      | `CaptureStatus` | From parent                    |
| `matchedName` | `string \| null`| Student name when match        |
| `matchedId`   | `string \| null`| Student ID when match          |

**State:** None.

**Functions:** None (no event handlers; only formatting like `new Date().toLocaleTimeString()` for “Recent Activity”).

**Rendering by status:**

- **`idle` and no `matchedName`:** “Waiting for capture” + “Capture a face image to begin matching” (UserCheck icon).
- **`fetching`:** “Identifying face...” + “Matching against enrolled records” (Loader2 spinner).
- **`match` and `matchedName`:** Green check; student name; “ID: {matchedId}”; “Attendance Marked” badge; optional “Recent Activity” row with name and time.
- **`no-match`:** “No match found” + “The captured face could not be identified” (UserX icon).

So: **MatchResult only reflects `status` and `matchedName`/`matchedId`; it does not call APIs or change state.**

---

### 6.8 `components/logo.tsx` – Logo

**Purpose:** Renders the FaceAttend branding: icon + text.

**Props:**

| Prop        | Type         | Description                |
|-------------|-------------|----------------------------|
| `className` | `string?`   | Optional extra CSS classes |

**State:** None. **Functions:** None.

**UI:** Flex container: small rounded square with **ScanFace** icon (primary background), then “FaceAttend” text (serif, bold). Used in **LoginForm** and **DashboardHeader**.

---

### 6.9 `components/theme-provider.tsx` – ThemeProvider

**Purpose:** Wraps children with **next-themes** `ThemeProvider` so the app can support light/dark theme (e.g. class on `html`). Not required for basic flow; use it in `App.tsx` or `main.tsx` if you want theme switching.

**Props:** Same as next-themes’ `ThemeProviderProps` (e.g. `children`, `defaultTheme`, `storageKey`, etc.).

**State:** Managed inside next-themes.

**Functions:** None in this file; just passes through to `NextThemesProvider`.

---

## 7. Data Flow & Integration Points

### State ownership

- **App:** `user` (login state).
- **AttendanceDashboard:** `status`, `matchedName`, `matchedId` (capture/result state).
- **LoginForm:** `username`, `password`, `error`, `isLoading` (local form state).
- **DashboardHeader:** `now` (local clock).
- **CameraCapture:** `streamActive`, `cameraError` (local camera state); receives `status` from parent.

### Event flow

1. **Login:** User submits form → `LoginForm.handleSubmit` → on success `onLogin(username)` → `App` sets `user` → dashboard mounts.
2. **Capture:** User clicks “Mark Attendance” → `CameraCapture.captureImage()` → canvas snapshot → `onCapture(imageData)` → `AttendanceDashboard.handleCapture(imageData)` → status “fetching”, then after 2 s mock result → `setStatus` + optional `setMatchedName`/`setMatchedId`.
3. **Refresh:** User clicks “Refresh” → `CameraCapture` calls `onRefresh()` → `AttendanceDashboard.handleRefresh()` → status and match state reset to idle.
4. **Logout:** User clicks Logout in header → `DashboardHeader` calls `onLogout()` → `App` sets `user` to `null` → login screen.

### Where to plug in a real backend

- **Login:** In `LoginForm.handleSubmit`, replace the `setTimeout` with a real auth API; on success still call `onLogin(username)` (or pass token and derive username elsewhere).
- **Face matching:** In `AttendanceDashboard.handleCapture`, replace the `setTimeout` with an API call that sends `imageData` (or a blob) to your face-matching service; then set `status`, `matchedName`, and `matchedId` from the API response (or set `status` to `"no-match"` on error/no match).

---

## 8. Extending the Application

- **Real auth:** API call in `LoginForm`; optional token storage (e.g. localStorage) and logout clearing it.
- **Real face API:** Replace mock in `AttendanceDashboard.handleCapture` with `fetch`/axios; handle loading and errors; map API response to `status`/`matchedName`/`matchedId`.
- **Persistence:** Add a backend or local store to record attendance events (e.g. student id, timestamp, session) when status is “match”.
- **Theme:** Wrap the app (e.g. in `App.tsx`) with `<ThemeProvider>` and add a theme toggle that uses `useTheme()` from next-themes.
- **Routing:** Add React Router and move login/dashboard to routes (e.g. `/`, `/dashboard`); optional protected route that redirects to login when `user` is null.

---

## 9. UI Folder (components/ui)

The **`components/ui`** folder holds reusable, styled UI primitives used across the app. They are built with **Radix UI** (accessibility, behavior) and **Tailwind CSS** (styling), and use the shared **`cn()`** helper from **`lib/utils.ts`** to merge class names (`clsx` + `tailwind-merge`).

### 9.1 Purpose

- **Consistency**: Same look and behavior for buttons, inputs, cards, etc.
- **Accessibility**: Radix handles focus, keyboard, and ARIA where applicable.
- **Composability**: Small, focused components you combine in feature components (e.g. `LoginForm`, `MatchResult`).

### 9.2 Utility: `lib/utils.ts`

- **`cn(...inputs: ClassValue[])`**  
  Merges class names: uses `clsx` to join conditional classes and `tailwind-merge` to resolve Tailwind conflicts. Used in every UI component for `className={cn(baseStyles, variantStyles, className)}`.

---

### 9.3 UI Components Used in This App

These are the ones referenced by the main feature components (login, dashboard, camera, match result).

#### Button (`components/ui/button.tsx`)

**Purpose:** Clickable button with multiple variants and sizes.

**Exports:** `Button`, `buttonVariants`.

**Props:** Extends `React.ComponentProps<'button'>` plus:

| Prop      | Type    | Description |
|-----------|---------|-------------|
| `variant` | `string`| `default`, `destructive`, `outline`, `secondary`, `ghost`, `link` |
| `size`    | `string`| `default`, `sm`, `lg`, `icon`, `icon-sm`, `icon-lg` |
| `asChild` | `boolean` | If true, renders as Radix `Slot` (one child receives props) instead of `<button>` |
| `className` | `string` | Extra classes (merged via `cn`) |

**Behavior:** Renders a `<button>` (or child via `Slot`) with `buttonVariants` applied. Handles disabled state, focus-visible ring, and aria-invalid styling.

**Used in:** `LoginForm` (Sign In), `DashboardHeader` (Logout), `CameraCapture` (Mark Attendance, Refresh).

---

#### Card (`components/ui/card.tsx`)

**Purpose:** Container and sub-parts for card-style content (header, title, description, content, footer).

**Exports:** `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent`, `CardFooter`.

**Components:**

- **Card** – Outer wrapper: rounded border, shadow, background from theme (`bg-card`).
- **CardHeader** – Top section; grid for title/description and optional action.
- **CardTitle** – Bold title text.
- **CardDescription** – Muted subtitle.
- **CardAction** – Optional action area (e.g. button) in the header.
- **CardContent** – Main body; horizontal padding.
- **CardFooter** – Bottom bar; optional border-top.

**Props:** Each extends `React.ComponentProps<'div'>` and accepts `className`.

**Used in:** `LoginForm` (login form card), `MatchResult` (recognition result card).

---

#### Input (`components/ui/input.tsx`)

**Purpose:** Single-line text input styled to match the design system.

**Exports:** `Input`.

**Props:** Standard `<input>` props (`type`, `value`, `onChange`, `placeholder`, `disabled`, `aria-invalid`, etc.) plus `className`. Forwards all to the native `<input>`.

**Behavior:** Themed border, focus ring, placeholder and disabled styles. Supports file upload styling when `type="file"`.

**Used in:** `LoginForm` (username and password fields).

---

#### Label (`components/ui/label.tsx`)

**Purpose:** Accessible label for form controls; wraps **Radix Label** (`@radix-ui/react-label`).

**Exports:** `Label`.

**Props:** Same as Radix `Label.Root` (e.g. `htmlFor`, `className`, children).

**Behavior:** Associates label with input via `htmlFor` / input `id`. Respects `group-data-[disabled]` and `peer-disabled` for disabled state styling.

**Used in:** `LoginForm` (labels for “Username” and “Password”).

---

### 9.4 Full List of UI Folder Files

| File | Purpose |
|------|--------|
| **accordion.tsx** | Expandable/collapsible sections (Radix Accordion). |
| **alert.tsx** | Alert message box (e.g. info, warning). |
| **alert-dialog.tsx** | Modal confirmation dialog (Radix AlertDialog). |
| **aspect-ratio.tsx** | Wrapper to enforce aspect ratio (Radix AspectRatio). |
| **avatar.tsx** | User avatar image or fallback initial (Radix Avatar). |
| **badge.tsx** | Small label/tag (e.g. “Attendance Marked”). |
| **breadcrumb.tsx** | Breadcrumb navigation. |
| **button.tsx** | Button with variants/sizes (see §9.3). |
| **button-group.tsx** | Group of buttons (e.g. segmented control). |
| **calendar.tsx** | Date picker calendar (react-day-picker). |
| **card.tsx** | Card container and sub-parts (see §9.3). |
| **carousel.tsx** | Horizontal carousel (Embla). |
| **chart.tsx** | Chart wrapper (Recharts). |
| **checkbox.tsx** | Checkbox control (Radix Checkbox). |
| **collapsible.tsx** | Collapsible content (Radix Collapsible). |
| **command.tsx** | Command palette / combobox (cmdk). |
| **context-menu.tsx** | Right-click context menu (Radix). |
| **dialog.tsx** | Modal dialog (Radix Dialog). |
| **drawer.tsx** | Slide-out drawer (Vaul). |
| **dropdown-menu.tsx** | Dropdown menu (Radix DropdownMenu). |
| **empty.tsx** | Empty state placeholder. |
| **field.tsx** | Form field wrapper (label + slot + message). |
| **form.tsx** | Form with react-hook-form + zod integration. |
| **hover-card.tsx** | Hover popover (Radix HoverCard). |
| **input.tsx** | Text input (see §9.3). |
| **input-group.tsx** | Input with leading/trailing addons. |
| **input-otp.tsx** | OTP/code input (input-otp). |
| **item.tsx** | List item with optional separator. |
| **kbd.tsx** | Keyboard key styling. |
| **label.tsx** | Form label (see §9.3). |
| **menubar.tsx** | Horizontal menu bar (Radix Menubar). |
| **navigation-menu.tsx** | Nav menu (Radix NavigationMenu). |
| **pagination.tsx** | Pagination controls. |
| **popover.tsx** | Popover panel (Radix Popover). |
| **progress.tsx** | Progress bar (Radix Progress). |
| **radio-group.tsx** | Radio group (Radix RadioGroup). |
| **resizable.tsx** | Resizable panels (react-resizable-panels). |
| **scroll-area.tsx** | Custom scrollable area (Radix ScrollArea). |
| **select.tsx** | Select dropdown (Radix Select). |
| **separator.tsx** | Horizontal/vertical divider. |
| **sheet.tsx** | Slide-over panel (Radix Dialog variant). |
| **sidebar.tsx** | App sidebar layout and parts. |
| **skeleton.tsx** | Loading skeleton placeholder. |
| **slider.tsx** | Slider control (Radix Slider). |
| **sonner.tsx** | Toast notifications (Sonner). |
| **spinner.tsx** | Loading spinner. |
| **switch.tsx** | Toggle switch (Radix Switch). |
| **table.tsx** | Table layout (Table, TableHeader, TableBody, etc.). |
| **tabs.tsx** | Tab list + panel (Radix Tabs). |
| **textarea.tsx** | Multi-line text input. |
| **toast.tsx** | Toast item (Radix Toast). |
| **toaster.tsx** | Toast viewport/container. |
| **toggle.tsx** | Toggle button (Radix Toggle). |
| **toggle-group.tsx** | Group of toggles (Radix ToggleGroup). |
| **tooltip.tsx** | Tooltip (Radix Tooltip). |
| **use-mobile.tsx** | Hook: detects mobile viewport (e.g. &lt; 768px). |
| **use-toast.ts** | Hook: show/dismiss toasts (toast API). |

---

## 10. Development Roadmap – What to Do Next

This section tracks progress against the **Facial Biometric Attendance Web Client** architecture and end-to-end flow. Use it to see what to do next and what comes after.

### Completed

- **Phase 1 — Web UI Foundation:** Camera preview, scan capture, snapshot preview (with bounding boxes).
- **Phase 2 (partial) — Face Detection:** face-api.js installed, models loaded, on scan → detect faces → draw bounding boxes.
- **Phase 3 — Matching Engine:** faceRecognitionNet + faceLandmark68TinyNet, compute descriptors, findBestMatch + top candidates, thresholds, mock roster.

---

### What to do next (in order)

**Next thing to complete:**  
**Phase 2 – Create face crop thumbnails** for each detected face (crop image per bounding box; store as data URL or blob for review UI and optional audit).

**After that:**  
**Phase 4 – Teacher review UI:** Review queue list (face crop + best match per face), Approve / Change match / Reject, bulk “Send Approved”.

**Then:**  
**Phase 5 – Backend integration:** Connect to mark-attendance API, handle success/failure and retries, session start/stop endpoints if needed.

**Then:**  
**Phase 6 – Audit & reports:** Store audit thumbnails or references (optional), event log export, attendance summary screen.

**Then:**  
**Phase 7 – Final enhancements:** MediaPipe hand-raise trigger (feature flag), optional offline mode (e.g. Electron), performance tuning and device testing.

---

### Full roadmap checklist (from your document)

| Phase | Item | Status |
|-------|------|--------|
| 1 | Camera preview | ✅ Done |
| 1 | Scan capture | ✅ Done |
| 1 | Snapshot preview polished | ✅ Done (with boxes) |
| 2 | Install face-api.js / models | ✅ Done |
| 2 | On scan → detect faces → draw bounding boxes | ✅ Done |
| 2 | **Create face crop thumbnails** | ⬜ **Next** |
| 3 | Load roster descriptors | ✅ Done (mock) |
| 3 | Compute best match + confidence | ✅ Done |
| 3 | Thresholding + top candidates | ✅ Done |
| 4 | Review queue list | ⬜ |
| 4 | Approve / change / reject | ⬜ |
| 4 | Bulk “Send Approved” | ⬜ |
| 5 | Connect to mark attendance API | ⬜ |
| 5 | Handle success/failure, retries | ⬜ |
| 5 | Session start/stop endpoints (if needed) | ⬜ |
| 6 | Store audit thumbnails or references (optional) | ⬜ |
| 6 | Event log export | ⬜ |
| 6 | Attendance summary screen | ⬜ |
| 7 | MediaPipe hand trigger feature flag | ⬜ |
| 7 | Offline mode (Electron) optional | ⬜ |
| 7 | Performance tuning + device testing | ⬜ |

---

**End of documentation.** For questions or updates, extend this file or keep a CHANGELOG next to it.
