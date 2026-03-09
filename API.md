# Tax Workbench API 명세서

> **버전**: 1.0
> **Base URL**: `/api`
> **Content-Type**: `application/json` (별도 명시 없는 경우)

---

## 목차

1. [개요](#개요)
2. [인증](#인증)
3. [공통 Headers](#공통-headers)
4. [오류 응답 (RFC 7807 ProblemDetail)](#오류-응답-rfc-7807-problemdetail)
5. [ETag 기반 Optimistic Locking](#etag-기반-optimistic-locking)
6. [WorkItem API](#workitem-api)
7. [Client API](#client-api)
8. [Export API](#export-api)
9. [User API](#user-api)
10. [Dead Letter API (Admin)](#dead-letter-api-admin)

---

## 개요

Tax Workbench는 세무사 사무실에서 50~200개 고객의 세무 업무를 관리하기 위한 시스템입니다. 모든 API는 `/api` prefix 아래에 위치하며, 오류 응답은 RFC 7807 ProblemDetail 형식을 따릅니다.

주요 특징:
- **Optimistic Locking**: ETag / If-Match 헤더를 사용한 동시성 제어
- **NDJSON Streaming**: 대량 데이터 초기 로드를 위한 스트리밍 엔드포인트
- **Delta Sync**: 마지막 동기화 이후 변경사항만 조회하는 엔드포인트

---

## 인증

현재 버전은 **개발 모드**로 인증이 없습니다. 사용자 식별은 `X-User-Id` 요청 헤더로 전달하며, 미전송 시 기본값 `kimtax`가 사용됩니다.

| Header | 필수 | 기본값 | 설명 |
|--------|------|--------|------|
| `X-User-Id` | 아니오 | `kimtax` | 현재 사용자 ID |

---

## 공통 Headers

### 요청 Headers

| Header | 용도 | 예시 |
|--------|------|------|
| `Content-Type` | 요청 본문 형식 | `application/json` |
| `If-Match` | Optimistic Locking 버전 지정 | `"3"` |
| `X-User-Id` | 사용자 식별 | `kimtax` |

### 응답 Headers

| Header | 용도 | 예시 |
|--------|------|------|
| `ETag` | 리소스의 현재 버전 | `"3"` |
| `X-Total-Count` | 페이징 시 전체 건수 | `150` |
| `X-Accel-Buffering` | Streaming 응답 시 프록시 버퍼링 비활성화 | `no` |
| `Cache-Control` | 캐시 제어 | `no-cache` |

---

## 오류 응답 (RFC 7807 ProblemDetail)

모든 오류 응답은 RFC 7807 ProblemDetail 형식을 따릅니다. 오류 메시지는 한국어로 제공됩니다.

### 기본 형식

```json
{
  "type": "/errors/optimistic-lock-conflict",
  "title": "데이터 충돌이 발생했습니다",
  "status": 409,
  "detail": "Row was updated or deleted by another transaction"
}
```

### 오류 유형 목록

| type URI | HTTP Status | title | 설명 |
|----------|-------------|-------|------|
| `/errors/optimistic-lock-conflict` | `409 Conflict` | 데이터 충돌이 발생했습니다 | ETag 버전 불일치 시 |
| `/errors/not-found` | `404 Not Found` | 리소스를 찾을 수 없습니다 | 존재하지 않는 리소스 조회 시 |
| `/errors/inactive-client` | `400 Bad Request` | INACTIVE 고객에 업무 생성 불가 | 비활성 고객에 업무 생성 시도 시 |
| `/errors/vip-assignee-required` | `400 Bad Request` | VIP 고객 업무에 담당자 필수 | VIP 고객 업무에 담당자 미지정 시 |
| `/errors/business-rule-violation` | `400 Bad Request` | 비즈니스 규칙 위반 | 기타 비즈니스 규칙 위반 시 |
| `/errors/invalid-biz-no` | `400 Bad Request` | 잘못된 사업자등록번호 형식 | 사업자등록번호 형식 오류 시 |
| `/errors/validation-failed` | `400 Bad Request` | 입력값 검증 실패 | `@Valid` 본문 검증 실패 시 (`fieldErrors` 속성 포함) |
| `/errors/constraint-violation` | `400 Bad Request` | 파라미터 검증 실패 | 쿼리 파라미터 `@Max` 등 검증 실패 시 (`violations` 속성 포함) |
| `/errors/export-limit-exceeded` | `429 Too Many Requests` | 동시 내보내기 제한 초과 | 동시 내보내기 요청 한도 초과 시 |
| `/errors/internal` | `500 Internal Server Error` | 서버 오류 | 처리되지 않은 서버 오류 |

### Optimistic Lock Conflict 응답 예시 (확장 필드 포함)

```json
{
  "type": "/errors/optimistic-lock-conflict",
  "title": "데이터 충돌이 발생했습니다",
  "status": 409,
  "detail": "WorkItem 42 has been modified. Expected version 2, but current version is 3.",
  "entityId": 42,
  "expectedVersion": 2,
  "actualVersion": 3
}
```

### Validation 오류 응답 예시 (fieldErrors 포함)

```json
{
  "type": "/errors/validation-failed",
  "title": "입력값 검증 실패",
  "status": 400,
  "detail": "입력값 검증에 실패했습니다.",
  "fieldErrors": {
    "clientId": "clientId는 필수입니다",
    "type": "type은 필수입니다"
  }
}
```

### 파라미터 검증 오류 응답 예시 (violations 포함)

```json
{
  "type": "/errors/constraint-violation",
  "title": "파라미터 검증 실패",
  "status": 400,
  "detail": "요청 파라미터 검증에 실패했습니다.",
  "violations": {
    "size": "size는 최대 100입니다"
  }
}
```

---

## ETag 기반 Optimistic Locking

리소스 수정 시 동시성 충돌을 방지하기 위해 ETag 기반 Optimistic Locking을 사용합니다.

### 사용 흐름

```
1. GET /api/work-items/42
   <- 200 OK
   <- ETag: "3"
   <- { "id": 42, ..., "version": 3 }

2. PATCH /api/work-items/42
   -> If-Match: "3"
   -> { "fields": { "assignee": "parktax" } }
   <- 200 OK
   <- ETag: "4"
   <- { "id": 42, ..., "version": 4 }
```

### 충돌 발생 시

```
PATCH /api/work-items/42
-> If-Match: "2"    ← 이미 version 3으로 변경됨
-> { "fields": { "assignee": "parktax" } }
<- 409 Conflict
<- {
     "type": "/errors/optimistic-lock-conflict",
     "title": "데이터 충돌이 발생했습니다",
     "status": 409,
     "detail": "...",
     "entityId": 42,
     "expectedVersion": 2,
     "actualVersion": 3
   }
```

### ETag 형식

- 응답: `ETag: "3"` (큰따옴표 포함)
- 요청: `If-Match: "3"` 또는 `If-Match: W/"3"` (Weak ETag도 허용)
- If-Match 헤더가 없거나 빈 값이면 버전 검사를 생략합니다

---

## WorkItem API

업무 항목(WorkItem) 관련 CRUD 및 관리 엔드포인트입니다.

### WorkItem 응답 객체

```json
{
  "id": 1,
  "clientId": 10,
  "clientName": "(주)한국세무",
  "bizNo": "123-45-67890",
  "tier": "VIP",
  "type": "VAT_RETURN",
  "status": "IN_PROGRESS",
  "assignee": "kimtax",
  "dueDate": "2026-03-25",
  "priority": "HIGH",
  "taxType": "부가가치세",
  "taxYear": 2025,
  "tags": ["urgent", "quarterly"],
  "memo": "1분기 부가세 신고",
  "completedAt": null,
  "statusChangedAt": "2026-03-01T10:30:00",
  "createdAt": "2026-02-15T09:00:00",
  "updatedAt": "2026-03-01T10:30:00",
  "version": 3
}
```

---

### 업무 생성

업무 항목을 새로 생성합니다.

| 항목 | 값 |
|------|-----|
| **Method** | `POST` |
| **Path** | `/api/work-items` |
| **Headers** | `X-User-Id` (선택) |

**Request Body**

```json
{
  "clientId": 10,
  "type": "VAT_RETURN",
  "assignee": "kimtax",
  "dueDate": "2026-03-25",
  "taxType": "부가가치세",
  "taxYear": 2025,
  "tags": ["quarterly"],
  "memo": "1분기 부가세 신고"
}
```

| 필드 | 타입 | 필수 | 설명 |
|------|------|------|------|
| `clientId` | Long | 예 | 고객 ID |
| `type` | String | 예 | 업무 유형 (WorkType enum) |
| `assignee` | String | 아니오 | 담당자 (최대 50자, VIP 고객은 필수) |
| `dueDate` | String (ISO date) | 아니오 | 마감일 |
| `taxType` | String | 아니오 | 세목 (최대 50자) |
| `taxYear` | Integer | 아니오 | 귀속연도 |
| `tags` | String[] | 아니오 | 태그 목록 (최대 20개) |
| `memo` | String | 아니오 | 메모 (최대 2000자) |

**Response**: `201 Created`

```json
{
  "id": 1,
  "clientId": 10,
  "clientName": "(주)한국세무",
  ...
  "version": 0
}
```

| Header | 값 |
|--------|-----|
| `ETag` | `"0"` |

| Status Code | 설명 |
|-------------|------|
| `201` | 생성 성공 |
| `400` | INACTIVE 고객 / VIP 담당자 미지정 / 입력값 오류 |
| `404` | 고객 ID를 찾을 수 없음 |

---

### 업무 단건 조회

| 항목 | 값 |
|------|-----|
| **Method** | `GET` |
| **Path** | `/api/work-items/{id}` |

**Response**: `200 OK`

```json
{
  "id": 1,
  "clientId": 10,
  "clientName": "(주)한국세무",
  ...
  "version": 3
}
```

| Header | 값 |
|--------|-----|
| `ETag` | `"3"` |

| Status Code | 설명 |
|-------------|------|
| `200` | 조회 성공 |
| `404` | 리소스를 찾을 수 없음 |

---

### 업무 인라인 수정 (PATCH)

개별 필드를 부분 수정합니다. Optimistic Locking이 적용됩니다.

| 항목 | 값 |
|------|-----|
| **Method** | `PATCH` |
| **Path** | `/api/work-items/{id}` |
| **Headers** | `If-Match` (권장), `X-User-Id` (선택) |

**Request Body**

```json
{
  "fields": {
    "assignee": "parktax",
    "dueDate": "2026-04-15",
    "priority": "HIGH",
    "type": "INCOME_TAX",
    "memo": "수정된 메모"
  }
}
```

수정 가능한 필드:

| 필드 | 타입 | 설명 |
|------|------|------|
| `assignee` | String | 담당자 |
| `dueDate` | String (ISO date) | 마감일 (자동으로 LocalDate 변환) |
| `priority` | String | 우선순위 (Priority enum, 자동 변환) |
| `type` | String | 업무 유형 (WorkType enum, 자동 변환) |
| `memo` | String | 메모 |
| `taxType` | String | 세목 |
| `taxYear` | Integer | 귀속연도 |
| `tags` | String[] | 태그 |

**Response**: `200 OK`

```json
{
  "id": 1,
  ...
  "version": 4
}
```

| Status Code | 설명 |
|-------------|------|
| `200` | 수정 성공 |
| `404` | 리소스를 찾을 수 없음 |
| `409` | Optimistic Lock 충돌 |

---

### 업무 상태 변경

| 항목 | 값 |
|------|-----|
| **Method** | `PATCH` |
| **Path** | `/api/work-items/{id}/status` |
| **Headers** | `If-Match` (권장), `X-User-Id` (선택) |

**Request Body**

```json
{
  "status": "IN_PROGRESS"
}
```

| 필드 | 타입 | 필수 | 설명 |
|------|------|------|------|
| `status` | String | 예 | WorkStatus enum 값 |

**Response**: `200 OK` (WorkItemResponse + ETag 헤더)

| Status Code | 설명 |
|-------------|------|
| `200` | 상태 변경 성공 |
| `400` | 잘못된 상태 전이 |
| `404` | 리소스를 찾을 수 없음 |
| `409` | Optimistic Lock 충돌 |

---

### 업무 일괄 수정

여러 업무 항목의 필드를 한 번에 수정합니다.

| 항목 | 값 |
|------|-----|
| **Method** | `PATCH` |
| **Path** | `/api/work-items/bulk` |
| **Headers** | `X-User-Id` (선택) |

**Request Body**

```json
{
  "ids": [1, 2, 3, 5],
  "fields": {
    "assignee": "parktax",
    "priority": "HIGH"
  }
}
```

| 필드 | 타입 | 필수 | 설명 |
|------|------|------|------|
| `ids` | Long[] | 예 | 수정할 업무 ID 목록 (최대 500건) |
| `fields` | Object | 예 | 수정할 필드 (PATCH와 동일) |

**Response**: `200 OK`

```json
{
  "success": [1, 2, 3],
  "failed": [
    { "id": 5, "reason": "WorkItem not found: 5" }
  ],
  "updatedItems": [
    { "id": 1, ... },
    { "id": 2, ... },
    { "id": 3, ... }
  ]
}
```

| Status Code | 설명 |
|-------------|------|
| `200` | 처리 완료 (부분 실패 포함) |

---

### 업무 삭제 (Soft Delete)

| 항목 | 값 |
|------|-----|
| **Method** | `DELETE` |
| **Path** | `/api/work-items/{id}` |

**Response**: `204 No Content`

| Status Code | 설명 |
|-------------|------|
| `204` | 삭제 성공 |
| `404` | 리소스를 찾을 수 없음 |

---

### 삭제된 업무 목록 조회

| 항목 | 값 |
|------|-----|
| **Method** | `GET` |
| **Path** | `/api/work-items/deleted` |

**Response**: `200 OK`

```json
[
  { "id": 7, "clientName": "(주)한국세무", "status": "DELETED", ... },
  ...
]
```

---

### 업무 복원

삭제된 업무를 복원합니다.

| 항목 | 값 |
|------|-----|
| **Method** | `POST` |
| **Path** | `/api/work-items/{id}/restore` |

**Response**: `200 OK` (복원된 WorkItemResponse)

| Status Code | 설명 |
|-------------|------|
| `200` | 복원 성공 |
| `404` | 리소스를 찾을 수 없음 |

---

### 업무 일괄 가져오기 (Bulk Import)

외부 데이터를 일괄로 가져옵니다.

| 항목 | 값 |
|------|-----|
| **Method** | `POST` |
| **Path** | `/api/work-items/bulk` |

> **참고**: 이 엔드포인트는 PATCH `/api/work-items/bulk`(일괄 수정)과 path가 동일하지만 HTTP method가 `POST`로 구분됩니다.

**Request Body**

```json
[
  {
    "clientId": 10,
    "type": "VAT_RETURN",
    "assignee": "kimtax",
    "dueDate": "2026-03-25",
    "taxType": "부가가치세",
    "taxYear": 2025
  },
  {
    "clientId": 11,
    "type": "INCOME_TAX",
    "assignee": "parktax",
    "dueDate": "2026-05-31"
  }
]
```

**Response**: `200 OK`

```json
{
  "totalRequested": 2,
  "successCount": 2,
  "failCount": 0,
  "failures": []
}
```

| Status Code | 설명 |
|-------------|------|
| `200` | 처리 완료 (부분 실패 포함) |

---

### 전체 데이터 Streaming (NDJSON Index)

전체 업무 데이터를 NDJSON(Newline Delimited JSON) 형식으로 스트리밍합니다. 프론트엔드 초기 로드용입니다.

| 항목 | 값 |
|------|-----|
| **Method** | `GET` |
| **Path** | `/api/work-items/index` |
| **Content-Type** | `application/x-ndjson` |

**Response**: `200 OK`

응답은 한 줄에 하나의 JSON 객체가 오는 NDJSON 형식입니다. 1,000건마다 flush됩니다.

```
{"id":1,"clientId":10,"clientName":"(주)한국세무","type":"VAT_RETURN","status":"IN_PROGRESS",...}\n
{"id":2,"clientId":11,"clientName":"세무법인 대한","type":"INCOME_TAX","status":"NOT_STARTED",...}\n
{"id":3,"clientId":12,...}\n
```

| 응답 Header | 값 | 설명 |
|-------------|-----|------|
| `X-Accel-Buffering` | `no` | Nginx 등 리버스 프록시의 버퍼링 비활성화 |
| `Cache-Control` | `no-cache` | 캐시 사용 안 함 |

---

### 업무 건수 조회

| 항목 | 값 |
|------|-----|
| **Method** | `GET` |
| **Path** | `/api/work-items/count` |

**Response**: `200 OK`

```json
{
  "count": 1523
}
```

---

### Delta Sync (변경분 조회)

마지막 동기화 이후의 변경사항(수정 + 삭제)을 조회합니다. 프론트엔드 폴링용입니다.

| 항목 | 값 |
|------|-----|
| **Method** | `GET` |
| **Path** | `/api/work-items/changes` |

**Query Parameters**

| 파라미터 | 타입 | 필수 | 설명 |
|----------|------|------|------|
| `since` | String (ISO datetime) | 예 | 마지막 동기화 시각 (UTC `Z` suffix 허용) |

**예시**: `GET /api/work-items/changes?since=2026-03-09T10:00:00Z`

**Response**: `200 OK`

```json
{
  "updated": [
    { "id": 42, "clientName": "(주)한국세무", "status": "COMPLETED", ... }
  ],
  "deleted": [7, 15],
  "serverTime": "2026-03-09T10:30:00"
}
```

| 필드 | 타입 | 설명 |
|------|------|------|
| `updated` | WorkItemResponse[] | since 이후 수정된 업무 목록 |
| `deleted` | Long[] | since 이후 삭제된 업무 ID 목록 |
| `serverTime` | String (ISO datetime) | 서버 현재 시각 (다음 폴링의 since 값으로 사용) |

---

### 업무 변경 이력 조회

특정 업무 항목의 변경 이력을 페이징으로 조회합니다.

| 항목 | 값 |
|------|-----|
| **Method** | `GET` |
| **Path** | `/api/work-items/{id}/history` |

**Query Parameters**

| 파라미터 | 타입 | 기본값 | 설명 |
|----------|------|--------|------|
| `page` | int | `0` | 페이지 번호 (0-based) |
| `size` | int | `20` | 페이지 크기 (최대 100) |

**Response**: `200 OK` (AuditResult 객체)

---

### 최근 변경 이력 조회

전체 시스템의 최근 변경 이력을 조회합니다. 필터링을 지원합니다.

| 항목 | 값 |
|------|-----|
| **Method** | `GET` |
| **Path** | `/api/work-items/history/recent` |

**Query Parameters**

| 파라미터 | 타입 | 기본값 | 설명 |
|----------|------|--------|------|
| `page` | int | `0` | 페이지 번호 (0-based) |
| `size` | int | `30` | 페이지 크기 (최대 100) |
| `changedBy` | String | - | 변경자 ID로 필터 |
| `fieldName` | String | - | 변경된 필드명으로 필터 |
| `search` | String | - | 검색어 |

**예시**: `GET /api/work-items/history/recent?page=0&size=30&changedBy=kimtax`

**Response**: `200 OK` (RecentChangesResult 객체)

---

## Client API

고객(Client) 관련 CRUD 엔드포인트입니다.

### Client 응답 객체

```json
{
  "id": 10,
  "name": "(주)한국세무",
  "bizNo": "123-45-67890",
  "type": "CORPORATION",
  "status": "ACTIVE",
  "tier": "VIP",
  "ceoName": "김대표",
  "contactEmail": "ceo@hankook.co.kr",
  "contactPhone": "02-1234-5678",
  "contractStartDate": "2024-01-01",
  "notes": "월 기장 계약",
  "createdAt": "2024-01-01T09:00:00",
  "updatedAt": "2026-03-01T14:30:00",
  "version": 2
}
```

---

### 고객 목록 조회

| 항목 | 값 |
|------|-----|
| **Method** | `GET` |
| **Path** | `/api/clients` |

**Query Parameters**

| 파라미터 | 타입 | 기본값 | 설명 |
|----------|------|--------|------|
| `page` | int | `0` | 페이지 번호 (0-based) |
| `size` | int | `100` | 페이지 크기 (최대 100) |

**Response**: `200 OK`

```json
[
  { "id": 10, "name": "(주)한국세무", ... },
  { "id": 11, "name": "세무법인 대한", ... }
]
```

| 응답 Header | 값 | 설명 |
|-------------|-----|------|
| `X-Total-Count` | `150` | 전체 고객 수 |

---

### 고객 생성

| 항목 | 값 |
|------|-----|
| **Method** | `POST` |
| **Path** | `/api/clients` |

**Request Body**

```json
{
  "name": "(주)한국세무",
  "type": "CORPORATION",
  "tier": "VIP",
  "bizNo": "123-45-67890",
  "ceoName": "김대표",
  "contactEmail": "ceo@hankook.co.kr",
  "contactPhone": "02-1234-5678",
  "contractStartDate": "2024-01-01",
  "notes": "월 기장 계약"
}
```

| 필드 | 타입 | 필수 | 설명 |
|------|------|------|------|
| `name` | String | 예 | 고객명 (최대 100자) |
| `type` | String | 예 | ClientType enum (예: `CORPORATION`, `INDIVIDUAL`) |
| `tier` | String | 예 | ClientTier enum (예: `VIP`, `STANDARD`) |
| `bizNo` | String | 아니오 | 사업자등록번호 (`###-##-#####` 형식) |
| `ceoName` | String | 아니오 | 대표자명 (최대 50자) |
| `contactEmail` | String | 아니오 | 연락 이메일 (최대 100자) |
| `contactPhone` | String | 아니오 | 연락 전화번호 (최대 20자) |
| `contractStartDate` | String (ISO date) | 아니오 | 계약 시작일 |
| `notes` | String | 아니오 | 비고 (최대 2000자) |

**Response**: `201 Created`

| Header | 값 |
|--------|-----|
| `ETag` | `"0"` |

| Status Code | 설명 |
|-------------|------|
| `201` | 생성 성공 |
| `400` | 사업자등록번호 형식 오류 / 입력값 검증 실패 |

---

### 고객 단건 조회

| 항목 | 값 |
|------|-----|
| **Method** | `GET` |
| **Path** | `/api/clients/{id}` |

**Response**: `200 OK` (ClientResponse + ETag 헤더)

| Status Code | 설명 |
|-------------|------|
| `200` | 조회 성공 |
| `404` | 리소스를 찾을 수 없음 |

---

### 고객 수정

| 항목 | 값 |
|------|-----|
| **Method** | `PATCH` |
| **Path** | `/api/clients/{id}` |
| **Headers** | `If-Match` (권장) |

**Request Body**: ClientRequest와 동일한 형식 (전체 필드 전송)

**Response**: `200 OK` (ClientResponse + ETag 헤더)

| Status Code | 설명 |
|-------------|------|
| `200` | 수정 성공 |
| `400` | 입력값 검증 실패 |
| `404` | 리소스를 찾을 수 없음 |
| `409` | Optimistic Lock 충돌 |

---

### 고객 상태 변경

| 항목 | 값 |
|------|-----|
| **Method** | `PATCH` |
| **Path** | `/api/clients/{id}/status` |
| **Headers** | `If-Match` (권장) |

**Request Body**

```json
{
  "status": "INACTIVE"
}
```

| 필드 | 타입 | 필수 | 설명 |
|------|------|------|------|
| `status` | String | 예 | ClientStatus enum 값 |

**Response**: `200 OK` (ClientResponse + ETag 헤더)

| Status Code | 설명 |
|-------------|------|
| `200` | 상태 변경 성공 |
| `409` | Optimistic Lock 충돌 |

---

### 고객 삭제

| 항목 | 값 |
|------|-----|
| **Method** | `DELETE` |
| **Path** | `/api/clients/{id}` |

**Response**

- 성공: `204 No Content`
- 삭제 불가 (연관 업무 존재 등): `409 Conflict`

```json
{
  "success": false,
  "reason": "연관된 업무가 존재합니다."
}
```

| Status Code | 설명 |
|-------------|------|
| `204` | 삭제 성공 |
| `409` | 연관 데이터로 인해 삭제 불가 |

---

## Export API

업무 데이터를 CSV 파일로 내보냅니다.

### CSV 내보내기

| 항목 | 값 |
|------|-----|
| **Method** | `GET` |
| **Path** | `/api/work-items/export` |
| **Content-Type** | `text/csv; charset=UTF-8` |

**Query Parameters**

| 파라미터 | 타입 | 필수 | 설명 |
|----------|------|------|------|
| `status` | String[] | 아니오 | 상태 필터 (WorkStatus enum, 복수 가능) |
| `assignee` | String | 아니오 | 담당자 필터 |
| `clientName` | String | 아니오 | 고객명 필터 |
| `tier` | String | 아니오 | 등급 필터 |
| `search` | String | 아니오 | 검색어 |
| `dueBefore` | String (ISO date) | 아니오 | 마감일 이전 필터 |
| `dueAfter` | String (ISO date) | 아니오 | 마감일 이후 필터 |
| `taxYear` | Integer | 아니오 | 귀속연도 필터 |
| `workType` | String | 아니오 | 업무 유형 필터 |
| `taxType` | String | 아니오 | 세목 필터 |
| `columns` | String[] | 아니오 | 내보낼 컬럼 지정 |
| `format` | String | 아니오 | 형식 (기본값: `csv`) |

**예시**: `GET /api/work-items/export?status=IN_PROGRESS&status=NOT_STARTED&assignee=kimtax&columns=clientName&columns=type&columns=status`

**Response**: `200 OK`

| 응답 Header | 값 |
|-------------|-----|
| `Content-Type` | `text/csv; charset=UTF-8` |
| `Content-Disposition` | `attachment; filename=workitems.csv` |

응답 본문은 CSV 스트리밍 데이터입니다.

| Status Code | 설명 |
|-------------|------|
| `200` | 내보내기 성공 |
| `429` | 동시 내보내기 제한 초과 |

---

## User API

사용자(담당자) 관련 엔드포인트입니다.

### 사용자 목록 조회

| 항목 | 값 |
|------|-----|
| **Method** | `GET` |
| **Path** | `/api/users` |

**Response**: `200 OK`

```json
[
  { "id": 1, "name": "kimtax", "role": "TAX_ACCOUNTANT" },
  { "id": 2, "name": "parktax", "role": "TAX_ACCOUNTANT" },
  { "id": 3, "name": "admin", "role": "ADMIN" }
]
```

---

## Dead Letter API (Admin)

처리 실패한 이벤트(Dead Letter)를 관리하는 어드민용 엔드포인트입니다.

### Dead Letter 목록 조회

| 항목 | 값 |
|------|-----|
| **Method** | `GET` |
| **Path** | `/api/dead-letters` |

**Response**: `200 OK`

```json
[
  {
    "id": 1,
    "eventType": "WORK_ITEM_UPDATED",
    "payload": "{\"workItemId\":42,...}",
    "failureReason": "Connection refused",
    "createdAt": "2026-03-09T10:00:00",
    "resolved": false,
    "resolvedAt": null
  }
]
```

---

### Dead Letter 삭제

| 항목 | 값 |
|------|-----|
| **Method** | `DELETE` |
| **Path** | `/api/dead-letters/{id}` |

**Response**: `204 No Content`

| Status Code | 설명 |
|-------------|------|
| `204` | 삭제 성공 |

---

## 엔드포인트 요약

| Method | Path | 설명 |
|--------|------|------|
| `GET` | `/api/work-items/index` | NDJSON 전체 데이터 스트리밍 |
| `GET` | `/api/work-items/count` | 업무 건수 조회 |
| `GET` | `/api/work-items/changes?since=` | Delta Sync 변경분 조회 |
| `POST` | `/api/work-items` | 업무 생성 |
| `GET` | `/api/work-items/{id}` | 업무 단건 조회 |
| `PATCH` | `/api/work-items/{id}` | 업무 인라인 수정 |
| `PATCH` | `/api/work-items/{id}/status` | 업무 상태 변경 |
| `PATCH` | `/api/work-items/bulk` | 업무 일괄 수정 |
| `DELETE` | `/api/work-items/{id}` | 업무 삭제 |
| `GET` | `/api/work-items/deleted` | 삭제된 업무 목록 |
| `POST` | `/api/work-items/{id}/restore` | 업무 복원 |
| `POST` | `/api/work-items/bulk` | 업무 일괄 가져오기 |
| `GET` | `/api/work-items/{id}/history` | 업무 변경 이력 |
| `GET` | `/api/work-items/history/recent` | 최근 변경 이력 |
| `GET` | `/api/work-items/export` | CSV 내보내기 |
| `GET` | `/api/clients` | 고객 목록 조회 |
| `POST` | `/api/clients` | 고객 생성 |
| `GET` | `/api/clients/{id}` | 고객 단건 조회 |
| `PATCH` | `/api/clients/{id}` | 고객 수정 |
| `PATCH` | `/api/clients/{id}/status` | 고객 상태 변경 |
| `DELETE` | `/api/clients/{id}` | 고객 삭제 |
| `GET` | `/api/users` | 사용자 목록 조회 |
| `GET` | `/api/dead-letters` | Dead Letter 목록 |
| `DELETE` | `/api/dead-letters/{id}` | Dead Letter 삭제 |
