# Backend Requirements: Add a Face (Reference Image)

**Document Title:** Backend API Requirements for "Add a Face" Feature  
**Version:** 1.0  
**Date:** February 2026  
**Module:** Mashmari Attendance Monitoring – Facial Recognition  
**Owner:** Frontend / Product  
**Audience:** Backend Development Team  

---

## 1. Executive Summary

The UI has been updated with an **"Add a Face"** flow that allows teachers to add an **additional reference image** for an existing student when the primary face fails to match (e.g., haircut, beard, glasses, different lighting). The **primary image is already stored in the database** from initial enrollment. This feature sends a **secondary reference image from the client** and expects the backend to persist it and associate it with the student.

---

## 2. Business Context

| Aspect | Description |
|--------|-------------|
| **Trigger** | Face capture during attendance does not match any enrolled student (possible appearance change) |
| **User action** | Teacher navigates to "Add a Face" tab, enters Student ID, captures a new reference face from the camera |
| **Goal** | Add the new image as an additional reference for that student to improve future matching |
| **Assumption** | The student already exists in `mam_school_students` with a primary reference image |

---

## 3. User Flow (as implemented in UI)

1. **Step 1: Enter Student ID** – Teacher enters the existing student’s ID (e.g. `"143"`).
2. **Step 2: Capture reference face** – Teacher captures one face image from the device camera.
3. **Submit** – Client sends the captured image to the backend.

**Notes:**
- No primary image is captured; it is assumed to already exist in the DB.
- Only one image (the new reference) is sent per request.

---

## 4. API Requirements

### 4.1 Add Reference Image Endpoint

The frontend expects an endpoint that accepts a **reference image for an existing student** and stores it in the system.

#### Option A: Extend existing update endpoint

If `PUT /api/mamSchoolStudent/updaterecordbyid/:id` already supports image updates:

- **Method:** `PUT`
- **Path:** `/api/mamSchoolStudent/updaterecordbyid/:id`
- **Path parameter:** `id` = Student_ID (string)
- **Request body:** `multipart/form-data`
  - `image` (file, required): JPEG/PNG face image
- **Auth:** Bearer token (same as other protected routes)
- **Success:** `2xx`
- **Errors:** `4xx` / `5xx` with JSON `{ "message": "..." }` or `{ "error": "..." }`

#### Option B: Dedicated add-reference-image endpoint

If a dedicated endpoint is preferred:

- **Method:** `POST`
- **Path:** `/api/mamSchoolStudent/addReferenceImage/:studentId` (or similar)
- **Path parameter:** `studentId` = Student_ID (string)
- **Request body:** `multipart/form-data`
  - `image` (file, required): JPEG/PNG face image
- **Auth:** Bearer token
- **Success response:** `200` or `201` (empty body or `{ "message": "Reference image added" }`)
- **Error response:** JSON with `message` or `error` describing the failure

### 4.2 Frontend Call (Current Implementation)

The frontend currently calls:

```http
PUT /api/mamSchoolStudent/updaterecordbyid/{studentId}
Content-Type: multipart/form-data; boundary=...
Authorization: Bearer <idToken>

Body: multipart form with field "image" (file)
```

**Filename format sent by client:** `ref_{StudentName}_{Student_ID}_{timestamp}.jpg`  
(e.g. `ref_Ali_Khan_143_1739876543210.jpg`)

---

## 5. Backend Behavior Requirements

### 5.1 Validation

- Validate that `studentId` exists in `mam_school_students` before processing.
- Validate that the request contains an `image` file.
- Validate image type (e.g. JPEG, PNG) and reasonable size limits (e.g. max 5MB).

### 5.2 Processing

- Accept the uploaded image and store it (e.g. S3 or equivalent).
- Associate the new image with the student in `mam_school_students` (or a related table for multiple reference images).

### 5.3 Database Considerations

**Current schema (mam_school_students):**
- Single `Ref_Image_filename` and `Ref_Image_filepath` per student.

**Options for multiple reference images:**

1. **Option A – Replace primary:**  
   Overwrite `Ref_Image_*` with the new image.  
   - Simple but loses the original primary image.

2. **Option B – Secondary reference table:**  
   Create a table such as `mam_student_reference_images`:
   - `Student_ID` (FK to `mam_school_students`)
   - `Ref_Image_filename`
   - `Ref_Image_filepath`
   - `created_at`
   - Primary image stays in `mam_school_students`, additional references in this table.

3. **Option C – Append to primary:**  
   Keep primary, and add a JSON/array column or separate table for extra reference paths.

**Recommendation:** Option B (separate table) or equivalent structure to support multiple reference images per student without overwriting the primary.

### 5.4 Face Encoding Pipeline

- If the backend maintains face encodings (e.g. in `mam_image_encodings` or similar), ensure the new reference image is processed by the ML pipeline to generate and store encodings.
- Associate encodings with the correct `Student_ID` so matching can use both primary and secondary references.

---

## 6. Error Handling

The frontend expects errors in the format:

```json
{
  "message": "Error description"
}
```

or

```json
{
  "error": "Error description"
}
```

**Suggested HTTP status codes:**

| Scenario | Status | Example message |
|----------|--------|------------------|
| Student ID not found | 404 | "Student not found" |
| Missing image | 400 | "Image file is required" |
| Invalid image format | 400 | "Invalid image format. JPEG or PNG required." |
| Auth failure | 401 | "Unauthorized" |
| Server error | 500 | "Failed to add reference image" |

---

## 7. Security & Compliance

- Validate Bearer token (Cognito JWT) for all requests.
- Ensure `Student_ID` is validated and scoped to the authenticated tenant/school where applicable.
- Store images in a secure location (e.g. private S3 bucket) with controlled access.
- Log operations for audit (e.g. who added a reference image and when).

---

## 8. Open Questions for Backend

1. Does `PUT /api/mamSchoolStudent/updaterecordbyid/:id` currently accept `multipart/form-data` with an image, or only JSON?
2. Is a dedicated `POST .../addReferenceImage/:studentId` endpoint preferred?
3. How should multiple reference images per student be stored (schema and storage)?
4. Does the face encoding pipeline need any changes to consume multiple reference images per student?

---

## 9. Summary Checklist

- [ ] Endpoint accepts `multipart/form-data` with an `image` file.
- [ ] Path uses `Student_ID` (e.g. path param or body).
- [ ] Student existence is validated before processing.
- [ ] Image is stored (S3 or equivalent) and linked to the student.
- [ ] Face encoding pipeline processes the new image (if applicable).
- [ ] Errors return JSON with `message` or `error`.
- [ ] Auth uses Bearer token consistent with other APIs.
- [ ] CORS allows the frontend origin (e.g. `http://localhost:5173` for dev).

---

## 10. Contact

For questions or clarification, contact the Frontend/Product team.
