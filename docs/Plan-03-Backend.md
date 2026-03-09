# Plan-03: 개발자 구현 계획 (Developer)

> Tax Workbench Implementation Plan v4.1 - Section 3
> 전체 인덱스: [Plan.md](Plan.md)

## 3.1 기술 스택 상세

**Backend:**
- Java 21 (Record, Pattern Matching, Virtual Threads 활용)
- Spring Boot 4.x
- Spring Data JPA + QueryDSL 5.x Jakarta (타입 안전한 동적 쿼리)
  - **주의**: Spring Boot 4.x는 Jakarta EE 11 기반. QueryDSL은 `querydsl-jpa:5.1.0:jakarta` classifier 사용 필수
  - **대안**: QueryDSL 호환 이슈 발생 시 Spring Data JPA Specifications (`Specification<T>`)로 대체 가능
- H2 Database (개발/제출) - PostgreSQL 호환 쿼리 작성
- Flyway (DB 마이그레이션)
- MapStruct (Domain <-> JPA Entity <-> DTO 매핑)

**Frontend:**
- React 19 + TypeScript (strict mode)
- TanStack Table v8 (고성능 headless 테이블)
- TanStack Virtual v3 (가상 스크롤 - 10만 건 렌더링 최적화)
- Zustand (인메모리 인덱스 스토어 + UI 상태)
- TanStack Query v5 (상세 데이터 fetch, 이력 조회 등 개별 서버 요청)
- Tailwind CSS v4 (다크 모드 포함)
- shadcn/ui (Radix UI 기반 컴포넌트: Dialog, Sheet, Popover, Select)
- cmdk v1 (커맨드 팔레트 - Linear과 동일 라이브러리)
- Sonner v2 (토스트 알림)
- @dnd-kit v6 (컬럼 드래그 리사이즈/재배치)
- react-day-picker (날짜 피커)

> **개발자 판단**: AG Grid를 쓰면 빠르게 구현 가능하지만, 번들 사이즈가 크고 라이선스 이슈가 있다. TanStack Table이 headless 특성상 디자인 자유도가 높고 가상화와의 통합이 자연스럽다.

## 3.2 API 설계 (RESTful)

```
# Client
GET    /api/clients                    # 목록 조회 (필터, 페이징)
POST   /api/clients                    # 생성
GET    /api/clients/{id}               # 상세
PATCH  /api/clients/{id}               # 부분 수정
DELETE /api/clients/{id}               # 삭제 (soft delete)

# WorkItem - Index & Delta Sync (Preloaded Architecture)
GET    /api/work-items/index           # 전체 요약 스트리밍 (NDJSON)
GET    /api/work-items/changes?since=  # 마지막 동기화 이후 변경분 반환
       # 응답: { updated: [WorkItemSummary...], deleted: [id1, id2...], serverTime: "ISO" }

# WorkItem - CRUD
GET    /api/work-items/{id}            # 상세 (풀 데이터 - 메모, 이력 포함)
POST   /api/work-items                 # 생성
PATCH  /api/work-items/{id}            # 인라인 편집 (ETag 필수)
DELETE /api/work-items/{id}            # 삭제

# Bulk & Export
POST   /api/work-items/bulk            # 대량 등록 (비동기, Job ID 반환)
GET    /api/work-items/bulk/{jobId}    # 진행률 조회
GET    /api/work-items/export          # CSV 스트리밍 다운로드

# Audit
GET    /api/work-items/{id}/history    # 변경 이력 조회 (페이징)
```

**API 에러 응답 형식 (RFC 7807 Problem Details):**
```json
{
  "type": "/errors/inactive-client",
  "title": "INACTIVE 고객에 업무 생성 불가",
  "status": 400,
  "detail": "Client#42는 INACTIVE 상태이므로 새 WorkItem을 생성할 수 없습니다.",
  "instance": "/api/work-items"
}
```

## 3.3 사용자 관리: 간단 선택 방식

**인증(로그인/회원가입) 없음.** 헤더 드롭다운으로 사용자 전환.

- DB에 `User` 테이블: `id`, `name`, `role` (시드 데이터로 사전 등록)
- 헤더 우측에 `[김세무 v]` 드롭다운 -> 클릭 시 사용자 목록 표시 -> 전환
- 선택된 사용자가 모든 API 요청의 `X-User-Id` 헤더로 전송
- 서버에서 `X-User-Id` -> `assignee`, `changedBy` 매핑

**시드 사용자:**

| ID | 이름 | 역할 |
|----|------|------|
| 1 | kimtax | 대표세무사 |
| 2 | parkacct | 담당세무사 |
| 3 | leetax | 담당세무사 |
| 4 | choirookie | 수습세무사 |

## 3.4 핵심 구현 포인트

**Domain Event 기반 Audit 구현:**
```java
// WorkItem 엔티티 내부
public void changeStatus(WorkStatus newStatus, String changedBy) {
    WorkStatus old = this.status;
    this.status = this.status.transitionTo(newStatus);
    registerEvent(new WorkItemFieldChanged(this.id, "status", old.name(), newStatus.name(), changedBy));
}
```

**WorkStatus Enum (전이 제한 없음):**
```java
public enum WorkStatus {
    TODO, IN_PROGRESS, DONE, HOLD;
}
```
> 상태 변경에 제한을 두지 않음. 모든 상태 간 자유롭게 전환 가능.

**BizNo Value Object:**
```java
public record BizNo(String value) {
    private static final Pattern PATTERN = Pattern.compile("\\d{3}-\\d{2}-\\d{5}");

    public BizNo {
        if (value != null && !PATTERN.matcher(value).matches())
            throw new InvalidBizNoException(value);
    }
}
```

## 3.5 구현 우선순위 (Sprint Plan)

### 3.5.0 테스트 전략

**선택**: 도메인 규칙과 동시성처럼 **버그가 나면 치명적인 부분만** 테스트한다.

| 테스트 대상 | 종류 | 왜 이것만 테스트하는가 |
|-----------|------|---------------------|
| 도메인 규칙 6가지 | 단위 테스트 | 비즈니스 규칙은 회귀 시 **비즈니스 피해** |
| WorkStatus enum 값 존재 | 단위 테스트 | 4개 상태값 존재 확인 |
| BizNo Value Object | 단위 테스트 | 형식 검증 누락 시 쓰레기 데이터 유입 |
| Client INACTIVE -> WorkItem 레이스 | 통합 테스트 | **SELECT FOR UPDATE 동작 증명** |
| Optimistic Lock 충돌 | 통합 테스트 | **ETag 409 응답 증명** |
| Bulk Import 부분 실패 | 통합 테스트 | 3,000건째 실패 시 앞의 2,000건은 커밋되는지 증명 |
| Client 파급 효과 | 통합 테스트 | INACTIVE 전환 시 TODO WorkItem이 HOLD로 바뀌는지 |

### 3.5.1 Bulk Import 실패 전략

```
5,000건 등록 요청 -> 1,000건씩 5청크로 분할

청크 1: 1~1,000건    -> 커밋 성공
청크 2: 1,001~2,000건 -> 커밋 성공
청크 3: 2,001~3,000건 -> 2,500건째 검증 오류 발생!
         -> 청크 3 전체 롤백 (2,001~3,000건 취소)
         -> 오류 행 기록: { row: 2500, error: "VIP 담당자 미지정" }
청크 4: 3,001~4,000건 -> 계속 진행, 커밋 성공
청크 5: 4,001~5,000건 -> 커밋 성공

최종 결과:
  성공: 4,000건 (청크 1,2,4,5)
  실패: 1,000건 (청크 3)
  오류 상세: [{ row: 2500, field: "assignee", error: "VIP 필수" }, ...]
```

### 3.5.2 구현 우선순위 (Sprint Plan)

**Phase 1 - Foundation (Day 1-2)**
- [ ] 프로젝트 스캐폴딩 (Backend: Spring Boot 4.x + Frontend: Vite + React 19)
- [ ] Domain 엔티티 + Value Object
- [ ] JPA Entity + Flyway 마이그레이션
- [ ] Client CRUD API
- [ ] WorkItem CRUD API + 도메인 규칙
- [ ] `GET /api/work-items/index` 스트리밍 endpoint
- [ ] **도메인 규칙 단위 테스트**
- [ ] **1만 건 시드 데이터 생성기**

**Phase 2 - Core Workbench (Day 3-4)**
- [ ] Optimistic Locking + ETag 인라인 편집 PATCH API
- [ ] Domain Event 기반 변경 이력 기록
- [ ] `GET /api/work-items/changes?since=` 델타 동기화 endpoint
- [ ] **동시성 통합 테스트**
- [ ] **1만 건 중간 성능 검증**
- [ ] 프론트: Preloaded Index + Zustand 인메모리 스토어
- [ ] 프론트: Progressive Loading
- [ ] 프론트: 가상 스크롤 테이블
- [ ] 프론트: 인라인 편집 UI + Tier 1 키보드 단축키
- [ ] 프론트: 필터/정렬
- [ ] 프론트: **대시보드 요약 패널**
- [ ] 프론트: **퀵필터**
- [ ] 프론트: 상태 요약 탭

**Phase 3 - Advanced Features (Day 5-6)**
- [ ] Bulk Import (청크 기반 + 진행률 API + **부분 실패 처리**)
- [ ] CSV Export (StreamingResponseBody + **필터 조건 연결** + 동시 제한)
- [ ] **Bulk Import 부분 실패 통합 테스트**
- [ ] **Client 파급 효과 통합 테스트**
- [ ] 충돌 감지 + 3-way Conflict Resolution UI
- [ ] 변경 이력 우측 서랍 (Airtable Activity Feed)
- [ ] 커스텀 Ctrl+F 검색 오버레이
- [ ] **업체명 클릭 -> Client 포커스 뷰**
- [ ] **경고 칩**
- [ ] Tier 2 키보드 단축키
- [ ] 기본 복사/붙여넣기

**Phase 4 - Polish (Day 7)**
- [ ] **10만 건 시드 데이터 + 최종 성능 검증**
- [ ] **100만 건 ChangeLog 시드 + 이력 조회 성능 검증**
- [ ] Tier 3 키보드 단축키 (커맨드 팔레트, 도메인 특화)
- [ ] 30초 델타 폴링 동기화
- [ ] 접근성(a11y) 검증
- [ ] README.md

**Phase 5 - Nice-to-have (시간 여유 시)**
- [ ] Ctrl+Z/Y 실행 취소
- [ ] 엑셀 -> 워크벤치 범위 붙여넣기
- [ ] 컬럼 드래그 리사이즈 + 표시/숨김 + 순서 재배치
- [ ] 다크 모드

> **v4.1 보완**: 사용자 확장성 기능(행 추가/삭제, 컨텍스트 메뉴, 열 커스터마이징 등)은 [Plan-06-Extensibility.md](Plan-06-Extensibility.md) 참조. Phase 2~3에 통합 구현.
