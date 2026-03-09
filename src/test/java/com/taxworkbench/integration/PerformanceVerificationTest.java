package com.taxworkbench.integration;

import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Performance verification tests for Plan.md Section 7 검증 기준.
 * Uses seed data (10k items, 200 clients) to verify API response times.
 *
 * Run: ./gradlew test --tests '*PerformanceVerificationTest' -Dspring.profiles.active=perf
 * Excluded from default test run by @Tag("performance").
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@ActiveProfiles("perf")
@Tag("performance")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class PerformanceVerificationTest {

    private MockMvc mockMvc;

    @Autowired
    private WebApplicationContext webApplicationContext;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext).build();
    }

    @Test
    @Order(1)
    @DisplayName("[검증] 시드 데이터 10,000건 이상 존재 확인")
    void seedDataExists() {
        Long clientCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM client", Long.class);
        Long workItemCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM work_item", Long.class);

        assertNotNull(clientCount);
        assertNotNull(workItemCount);
        assertTrue(clientCount >= 200, "Expected >= 200 clients, got: " + clientCount);
        assertTrue(workItemCount >= 10_000, "Expected >= 10,000 work items, got: " + workItemCount);

        System.out.printf("[PERF] Seed data: %d clients, %d work items%n", clientCount, workItemCount);
    }

    @Test
    @Order(2)
    @DisplayName("[검증] NDJSON Index 스트리밍: 10,000건 전체 전송 < 10초")
    void indexStreaming_10kItems_under10s() throws Exception {
        long start = System.currentTimeMillis();

        MvcResult result = mockMvc.perform(get("/work-items/index"))
                .andExpect(status().isOk())
                .andReturn();

        long elapsed = System.currentTimeMillis() - start;

        // Count NDJSON lines (each line = 1 WorkItem)
        String body = result.getResponse().getContentAsString();
        long lineCount = body.lines().filter(line -> !line.isBlank()).count();

        System.out.printf("[PERF] Index streaming: %d items in %dms%n", lineCount, elapsed);
        assertTrue(lineCount >= 10_000, "Expected >= 10,000 items in stream, got: " + lineCount);
        assertTrue(elapsed < 10_000, "Index streaming should complete in < 10s, took: %dms".formatted(elapsed));
    }

    @Test
    @Order(3)
    @DisplayName("[검증] Delta Sync 응답 시간 < 500ms")
    void deltaSyncResponse_under500ms() throws Exception {
        long start = System.currentTimeMillis();

        mockMvc.perform(get("/work-items/changes")
                        .param("since", "2026-03-01T00:00:00"))
                .andExpect(status().isOk());

        long elapsed = System.currentTimeMillis() - start;
        System.out.printf("[PERF] Delta sync: %dms%n", elapsed);
        assertTrue(elapsed < 500, "Delta sync should respond in < 500ms, took: %dms".formatted(elapsed));
    }

    @Test
    @Order(4)
    @DisplayName("[검증] 단일 WorkItem GET 응답 시간 < 100ms")
    void singleItemGet_under100ms() throws Exception {
        Long itemId = jdbcTemplate.queryForObject(
                "SELECT MIN(id) FROM work_item WHERE deleted = false", Long.class);
        assertNotNull(itemId);

        // Warm up
        mockMvc.perform(get("/work-items/" + itemId)).andExpect(status().isOk());

        // Measure
        long start = System.currentTimeMillis();
        mockMvc.perform(get("/work-items/" + itemId))
                .andExpect(status().isOk())
                .andExpect(header().exists("ETag"));
        long elapsed = System.currentTimeMillis() - start;

        System.out.printf("[PERF] Single item GET: %dms%n", elapsed);
        assertTrue(elapsed < 100, "Single item GET should respond in < 100ms, took: %dms".formatted(elapsed));
    }

    @Test
    @Order(5)
    @DisplayName("[검증] Client 목록 (200건) 응답 시간 < 200ms")
    void clientList_under200ms() throws Exception {
        // Warm up
        mockMvc.perform(get("/clients")).andExpect(status().isOk());

        long start = System.currentTimeMillis();
        mockMvc.perform(get("/clients"))
                .andExpect(status().isOk());
        long elapsed = System.currentTimeMillis() - start;

        System.out.printf("[PERF] Client list: %dms%n", elapsed);
        assertTrue(elapsed < 200, "Client list should respond in < 200ms, took: %dms".formatted(elapsed));
    }

    @Test
    @Order(6)
    @DisplayName("[검증] CSV Export 스트리밍: 10,000건 완료 < 30초")
    void csvExport_under30s() throws Exception {
        long start = System.currentTimeMillis();

        MvcResult result = mockMvc.perform(get("/work-items/export"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "text/csv; charset=UTF-8"))
                .andReturn();

        long elapsed = System.currentTimeMillis() - start;

        String csv = result.getResponse().getContentAsString();
        long lines = csv.lines().count();

        System.out.printf("[PERF] CSV export: %d lines in %dms%n", lines, elapsed);
        assertTrue(elapsed < 30_000, "CSV export should complete in < 30s, took: %dms".formatted(elapsed));
    }

    @Test
    @Order(7)
    @DisplayName("[검증] 변경 이력 조회: 100건 이력 대상 < 200ms")
    void historyQuery_withManyLogs_under200ms() throws Exception {
        Long workItemId = jdbcTemplate.queryForObject(
                "SELECT MIN(id) FROM work_item WHERE deleted = false", Long.class);
        assertNotNull(workItemId);

        // Seed 100 change log entries
        for (int i = 0; i < 100; i++) {
            jdbcTemplate.update("""
                INSERT INTO field_change_log (work_item_id, field_name, old_value, new_value, changed_by, changed_at)
                VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                """, workItemId, "status", "TODO", "IN_PROGRESS", "kimtax");
        }

        long start = System.currentTimeMillis();
        mockMvc.perform(get("/work-items/" + workItemId + "/history")
                        .param("page", "0")
                        .param("size", "20"))
                .andExpect(status().isOk());
        long elapsed = System.currentTimeMillis() - start;

        System.out.printf("[PERF] History query (100 entries): %dms%n", elapsed);
        assertTrue(elapsed < 200, "History query should respond in < 200ms, took: %dms".formatted(elapsed));
    }

    @Test
    @Order(8)
    @DisplayName("[검증] Bulk Import 1,000건 < 5초")
    void bulkImport_1000items_under5s() throws Exception {
        Long clientId = jdbcTemplate.queryForObject(
                "SELECT MIN(id) FROM client WHERE deleted = false AND status = 'ACTIVE'", Long.class);
        assertNotNull(clientId);

        // Build 1000 items JSON
        StringBuilder json = new StringBuilder("[");
        for (int i = 0; i < 1000; i++) {
            if (i > 0) json.append(",");
            json.append("""
                {"clientId":%d,"type":"REVIEW","assignee":"kimtax"}
                """.formatted(clientId));
        }
        json.append("]");

        long start = System.currentTimeMillis();
        mockMvc.perform(post("/work-items/bulk")
                        .contentType("application/json")
                        .content(json.toString()))
                .andExpect(status().isOk());
        long elapsed = System.currentTimeMillis() - start;

        System.out.printf("[PERF] Bulk import 1,000 items: %dms%n", elapsed);
        assertTrue(elapsed < 5_000, "Bulk import 1,000 items should complete in < 5s, took: %dms".formatted(elapsed));
    }
}
