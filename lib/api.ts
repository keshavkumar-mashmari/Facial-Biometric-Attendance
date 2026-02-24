/**
 * Mashmari Attendance Monitoring API client.
 * Per DB_Dictionary_and_API_Contract:
 * - Prod: https://api.monitoring.mashmari.in
 * - Dev: use empty string to hit Vite proxy (avoids CORS); set VITE_API_URL to override.
 */

const raw = import.meta.env.VITE_API_URL
const API_BASE =
  raw != null && raw !== ""
    ? String(raw).replace(/\/$/, "")
    : import.meta.env.DEV
      ? ""
      : "https://api.monitoring.mashmari.in"

const AUTH_STORAGE_KEY = "mam-auth"

export interface AuthTokens {
  idToken: string
  accessToken: string
  refreshToken: string
  expiresIn: number
  username: string
}

export interface SchoolRecord {
  School_ID: number
  School_Name: string
  Class_ID: number
  Class_Name: string
  API_User_ID: string
  Location_ID: string
}

export interface StudentRecord {
  School_ID: number
  Class_ID: number
  Student_ID: string
  Ref_Image_filename: string
  Ref_Image_filepath: string
  Ref_Image_Create_DateTime?: string
  Ref_Image_Update_DateTime?: string
  Ref_Image_Update_Count?: number
  Location_ID?: string
  StudentName: string
  School_Name?: string
  Class_Name?: string
}

export interface AttendanceCreatePayload {
  API_User_ID: string
  Upload_timestamp: string
  Matched_User_ID: string | null
  Image_filename: string
  Image_storage_path: string
  match_outcome: "Positive" | "Negative"
  Status_Pending: "Yes" | "No"
  Latitude: number
  Longitude: number
}

function getAuthHeaders(): Record<string, string> {
  const stored = localStorage.getItem(AUTH_STORAGE_KEY)
  if (!stored) return {}
  try {
    const { idToken } = JSON.parse(stored) as AuthTokens
    if (idToken) return { Authorization: `Bearer ${idToken}` }
  } catch {
    // ignore
  }
  return {}
}

async function handleResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg =
      (data as { message?: string })?.message ??
      (data as { error?: string })?.error ??
      `Request failed: ${res.status}`
    throw new Error(msg)
  }
  return data as T
}

/** Static demo credentials when API is not deployed */
const DEMO_USERNAME = "demo"
const DEMO_PASSWORD = "demo123"

/** Login with Cognito credentials, or static demo when API unavailable */
export async function login(username: string, password: string): Promise<AuthTokens> {
  if (username === DEMO_USERNAME && password === DEMO_PASSWORD) {
    const tokens: AuthTokens = {
      idToken: "demo-token",
      accessToken: "demo-access",
      refreshToken: "demo-refresh",
      expiresIn: 3600,
      username: DEMO_USERNAME,
    }
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(tokens))
    return tokens
  }

  const res = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  })
  const data = await handleResponse<{
    idToken: string
    accessToken: string
    refreshToken: string
    expiresIn: number
  }>(res)
  const tokens: AuthTokens = { ...data, username }
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(tokens))
  return tokens
}

export function logout(): void {
  localStorage.removeItem(AUTH_STORAGE_KEY)
}

export function getStoredAuth(): AuthTokens | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as AuthTokens
  } catch {
    return null
  }
}

/** Create attendance record (mark attendance) */
export async function createAttendance(payload: AttendanceCreatePayload): Promise<{ id: number }> {
  const res = await fetch(`${API_BASE}/mam/create`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAuthHeaders() },
    body: JSON.stringify(payload),
  })
  return handleResponse<{ id: number }>(res)
}

/** List school records (for API_User_ID selection) */
export async function getSchools(params?: {
  page?: number
  limit?: number
}): Promise<{ totalPages: number; currentPage: number; records: SchoolRecord[] }> {
  const q = new URLSearchParams()
  if (params?.page) q.set("page", String(params.page))
  if (params?.limit) q.set("limit", String(params.limit))
  const res = await fetch(`${API_BASE}/api/mamschool/get?${q}`, {
    headers: getAuthHeaders(),
  })
  return handleResponse(res)
}

/** List students (paginated, filterable) */
export async function getStudents(params?: {
  page?: number
  limit?: number
  School_Name?: string
  Class_Name?: string
  StudentName?: string
}): Promise<{
  totalRecords: number
  totalPages: number
  currentPage: number
  students: StudentRecord[]
}> {
  const q = new URLSearchParams()
  if (params?.page) q.set("page", String(params.page))
  if (params?.limit) q.set("limit", String(params.limit))
  if (params?.School_Name) q.set("School_Name", params.School_Name)
  if (params?.Class_Name) q.set("Class_Name", params.Class_Name)
  if (params?.StudentName) q.set("StudentName", params.StudentName)
  const res = await fetch(`${API_BASE}/api/mamSchoolStudent/get?${q}`, {
    headers: getAuthHeaders(),
  })
  return handleResponse(res)
}

/**
 * Add reference image for existing student. Persists to mam_school_students as Ref_Image.
 * Uses PUT update endpoint with multipart. Adapt path/body if your API differs.
 */
export async function addReferenceImage(
  studentId: string,
  imageBlob: Blob,
  filename = "ref_face.jpg"
): Promise<void> {
  const form = new FormData()
  form.append("image", imageBlob, filename)

  const res = await fetch(
    `${API_BASE}/api/mamSchoolStudent/updaterecordbyid/${encodeURIComponent(studentId)}`,
    {
      method: "PUT",
      headers: getAuthHeaders(),
      body: form,
    }
  )
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(
      (data as { message?: string })?.message ??
        (data as { error?: string })?.error ??
        "Failed to add reference image"
    )
  }
}

/** Register new student with image upload (multipart) */
export async function createStudentWithImage(
  schoolName: string,
  className: string,
  studentName: string,
  imageBlob: Blob,
  filename = "face.jpg"
): Promise<{ message: string; S3FilePath: string }> {
  const form = new FormData()
  form.append("School_Name", schoolName)
  form.append("Class_Name", className)
  form.append("StudentName", studentName)
  form.append("image", imageBlob, filename)

  const res = await fetch(`${API_BASE}/api/mamSchoolStudent/createStudentWithImage`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: form,
  })
  return handleResponse(res)
}
