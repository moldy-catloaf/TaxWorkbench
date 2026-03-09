package com.taxworkbench.config;

import com.taxworkbench.domain.client.ClientStatus;
import com.taxworkbench.domain.client.ClientTier;
import com.taxworkbench.domain.client.ClientType;
import com.taxworkbench.domain.workitem.Priority;
import com.taxworkbench.domain.workitem.WorkStatus;
import com.taxworkbench.domain.workitem.WorkType;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.ThreadLocalRandom;

@Component
public class SeedDataGenerator implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(SeedDataGenerator.class);

    private final JdbcTemplate jdbcTemplate;

    @Value("${seed.mode:10k}")
    private String seedMode;

    @Value("${seed.enabled:true}")
    private boolean seedEnabled;

    @Value("${seed.history:false}")
    private boolean seedHistory;

    private static final String[] COMPANY_PREFIXES = {
            "한빛", "별빛", "하늘", "태양", "달빛", "산들", "바다", "구름", "나래", "미래",
            "새벽", "푸른", "은빛", "금빛", "초록", "보라", "솔", "참", "한울", "다온",
            "세한", "대한", "우리", "첫", "새", "늘", "고운", "맑은", "밝은", "가온"
    };

    private static final String[] COMPANY_SUFFIXES = {
            "테크", "소프트", "시스템", "솔루션", "컨설팅", "물산", "건설", "유통", "제약",
            "식품", "전자", "화학", "금융", "미디어", "에너지", "바이오", "로지스틱스",
            "커머스", "디자인", "플래닝", "인터내셔널", "홀딩스", "네트웍스", "파트너스"
    };

    private static final String[] PERSON_NAMES = {
            "김대표", "이사장", "박대표", "최회장", "정대표", "강사장", "조대표", "윤대표",
            "장대표", "임대표", "한대표", "오대표", "서대표", "신대표", "권대표", "황대표",
            "안대표", "송대표", "전대표", "홍대표"
    };

    private static final String[] ASSIGNEES = {"kimtax", "parkacct", "leetax", "choirookie"};

    private static final String[] TAX_TYPES = {"CORPORATE_TAX", "INCOME_TAX", "VAT", "WITHHOLDING_TAX"};

    private static final String[] TAG_POOL = {
            "VIP", "3월마감", "법인세", "소득세", "부가세", "원천세", "검토필요",
            "서류미비", "1차완료", "2차검토", "긴급", "이월", "신규", "정기"
    };

    private static final String[] HISTORY_FIELDS = {"status", "assignee", "priority", "dueDate", "memo", "taxType", "tags"};
    private static final String[] STATUS_VALUES = {"TODO", "IN_PROGRESS", "DONE", "HOLD"};
    private static final String[] PRIORITY_VALUES = {"URGENT", "HIGH", "NORMAL", "LOW"};

    public SeedDataGenerator(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(String... args) {
        // Always ensure critical indexes exist (Hibernate ddl-auto doesn't create them)
        ensureIndexes();

        // Always ensure users exist (even if other seed data already exists)
        generateUsers();

        if (!seedEnabled) {
            log.info("Seed data generation is disabled");
            return;
        }

        Long clientCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM client", Long.class);
        if (clientCount != null && clientCount > 0) {
            log.info("Seed data already exists ({} clients). Skipping.", clientCount);
            return;
        }

        int clientTarget = 500;
        int workItemTarget;
        switch (seedMode) {
            case "100k" -> workItemTarget = 100_000;
            case "50k" -> workItemTarget = 50_000;
            case "40k" -> workItemTarget = 40_000;
            default -> workItemTarget = 10_000;
        }

        log.info("Generating seed data: {} clients, {} work items (mode: {}, history: {})",
                clientTarget, workItemTarget, seedMode, seedHistory);
        long start = System.currentTimeMillis();
        List<Long> clientIds = generateClients(clientTarget);
        List<Long> workItemIds = generateWorkItems(clientIds, workItemTarget);

        if (seedHistory) {
            generateHistory(workItemIds);
        }

        long elapsed = System.currentTimeMillis() - start;
        log.info("Seed data generation completed in {}ms", elapsed);
    }

    private void generateUsers() {
        Long count = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM users", Long.class);
        if (count != null && count > 0) {
            log.info("Users already exist ({}). Skipping.", count);
            return;
        }
        log.info("Generating seed users...");
        jdbcTemplate.batchUpdate(
                "INSERT INTO users (name, role, created_at) VALUES (?, ?, CURRENT_TIMESTAMP)",
                List.of(
                        new Object[]{"kimtax", "HEAD_ACCOUNTANT"},
                        new Object[]{"parkacct", "ACCOUNTANT"},
                        new Object[]{"leetax", "ACCOUNTANT"},
                        new Object[]{"choirookie", "TRAINEE"}
                )
        );
        log.info("Generated {} users", 4);
    }

    private void ensureIndexes() {
        // Check if tables exist first (Flyway may not have run yet on fresh DB)
        try {
            jdbcTemplate.queryForObject("SELECT COUNT(*) FROM work_item WHERE 1=0", Long.class);
        } catch (Exception e) {
            log.info("Tables not yet created, skipping index check (Flyway will handle it)");
            return;
        }

        log.info("Ensuring critical database indexes exist...");
        jdbcTemplate.execute("CREATE INDEX IF NOT EXISTS idx_change_log_work_item_id ON field_change_log(work_item_id)");
        jdbcTemplate.execute("CREATE INDEX IF NOT EXISTS idx_change_log_work_item_date ON field_change_log(work_item_id, changed_at DESC)");
        jdbcTemplate.execute("CREATE INDEX IF NOT EXISTS idx_change_log_changed_at_desc ON field_change_log(changed_at DESC)");
        jdbcTemplate.execute("CREATE INDEX IF NOT EXISTS idx_change_log_changed_by_at ON field_change_log(changed_by, changed_at DESC)");
        jdbcTemplate.execute("CREATE INDEX IF NOT EXISTS idx_work_item_client_id ON work_item(client_id)");
        jdbcTemplate.execute("CREATE INDEX IF NOT EXISTS idx_work_item_status ON work_item(status)");
        jdbcTemplate.execute("CREATE INDEX IF NOT EXISTS idx_work_item_assignee ON work_item(assignee)");
        jdbcTemplate.execute("CREATE INDEX IF NOT EXISTS idx_work_item_due_date ON work_item(due_date)");
        jdbcTemplate.execute("CREATE INDEX IF NOT EXISTS idx_work_item_updated_at ON work_item(updated_at)");
        jdbcTemplate.execute("CREATE INDEX IF NOT EXISTS idx_work_item_deleted ON work_item(deleted)");
        jdbcTemplate.execute("CREATE INDEX IF NOT EXISTS idx_work_item_deleted_id ON work_item(deleted, id)");
        jdbcTemplate.execute("CREATE INDEX IF NOT EXISTS idx_work_item_deleted_updated_at ON work_item(deleted, updated_at)");
        jdbcTemplate.execute("CREATE INDEX IF NOT EXISTS idx_work_item_client_status_deleted ON work_item(client_id, status, deleted)");
        log.info("Index check completed");
    }

    private List<Long> generateClients(int count) {
        List<Long> ids = new ArrayList<>();
        Random rng = new Random(42);

        int batchSize = 200;
        List<Object[]> batch = new ArrayList<>(batchSize);

        for (int i = 0; i < count; i++) {
            ClientTier tier;
            double p = rng.nextDouble();
            if (p < 0.10) tier = ClientTier.VIP;
            else if (p < 0.40) tier = ClientTier.PREMIUM;
            else tier = ClientTier.BASIC;

            ClientType type = rng.nextDouble() < 0.7 ? ClientType.CORPORATE : ClientType.INDIVIDUAL;
            ClientStatus status = rng.nextDouble() < 0.05 ? ClientStatus.INACTIVE : ClientStatus.ACTIVE;

            String name;
            if (type == ClientType.CORPORATE) {
                name = "(주)" + COMPANY_PREFIXES[rng.nextInt(COMPANY_PREFIXES.length)]
                        + COMPANY_SUFFIXES[rng.nextInt(COMPANY_SUFFIXES.length)];
            } else {
                name = PERSON_NAMES[rng.nextInt(PERSON_NAMES.length)] + (i + 1);
            }

            String bizNo = null;
            if (type == ClientType.CORPORATE) {
                bizNo = "%03d-%02d-%05d".formatted(
                        100 + rng.nextInt(900), rng.nextInt(100), 10000 + rng.nextInt(90000));
            }

            String ceoName = PERSON_NAMES[rng.nextInt(PERSON_NAMES.length)];
            LocalDate contractStart = LocalDate.of(2020 + rng.nextInt(6), 1 + rng.nextInt(12), 1 + rng.nextInt(28));

            batch.add(new Object[]{
                    name, bizNo, type.name(), status.name(), tier.name(), ceoName,
                    "contact" + i + "@example.com",
                    "010-" + (1000 + rng.nextInt(9000)) + "-" + (1000 + rng.nextInt(9000)),
                    contractStart, rng.nextDouble() < 0.3 ? "특이사항: 고객 " + i : null
            });

            if (batch.size() >= batchSize) {
                insertClientBatch(batch);
                batch.clear();
            }
        }

        if (!batch.isEmpty()) {
            insertClientBatch(batch);
        }

        // Fetch all generated client IDs
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT id FROM client ORDER BY id");
        for (var row : rows) {
            ids.add((Long) row.get("id"));
        }

        log.info("Generated {} clients", count);
        return ids;
    }

    private void insertClientBatch(List<Object[]> batch) {
        jdbcTemplate.batchUpdate("""
            INSERT INTO client (name, biz_no, type, status, tier, ceo_name, contact_email, contact_phone,
                contract_start_date, notes, deleted, created_at, updated_at, version)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0)
            """, batch);
    }

    private List<Long> generateWorkItems(List<Long> clientIds, int totalCount) {
        Random rng = new Random(42);

        List<Map<String, Object>> clients = jdbcTemplate.queryForList(
                "SELECT id, name, biz_no, tier, status FROM client WHERE deleted = false");

        Map<Long, Map<String, Object>> clientMap = new HashMap<>();
        for (var c : clients) {
            clientMap.put((Long) c.get("id"), c);
        }

        int batchSize = 2000;
        List<Object[]> batch = new ArrayList<>(batchSize);

        for (int i = 0; i < totalCount; i++) {
            Long clientId = clientIds.get(rng.nextInt(clientIds.size()));
            var client = clientMap.get(clientId);
            if (client == null) continue;

            String clientName = (String) client.get("name");
            String bizNo = (String) client.get("biz_no");
            String tierStr = (String) client.get("tier");
            ClientTier tier = ClientTier.valueOf(tierStr);

            WorkType type = WorkType.values()[rng.nextInt(WorkType.values().length)];
            WorkStatus status = randomStatus(rng);
            String assignee = ASSIGNEES[rng.nextInt(ASSIGNEES.length)];
            String taxType = TAX_TYPES[rng.nextInt(TAX_TYPES.length)];
            int taxYear = 2025;
            Priority priority = tier == ClientTier.VIP ? Priority.HIGH :
                    (rng.nextDouble() < 0.1 ? Priority.URGENT : Priority.NORMAL);

            LocalDate dueDate = LocalDate.of(2026, 1 + rng.nextInt(5), 1 + rng.nextInt(28));
            LocalDateTime now = LocalDateTime.now();
            LocalDateTime statusChangedAt = now.minusDays(rng.nextInt(30));
            LocalDateTime completedAt = status == WorkStatus.DONE ? statusChangedAt : null;

            List<String> tags = randomTags(rng, tier);
            String tagsJson = tags.isEmpty() ? null : "[" + String.join(",", tags.stream().map(t -> "\"" + t + "\"").toList()) + "]";
            String memo = rng.nextDouble() < 0.4 ? "메모 " + i : null;

            batch.add(new Object[]{
                    clientId, clientName, bizNo, tier.name(), type.name(), status.name(), assignee,
                    dueDate, priority.name(), taxType, taxYear, tagsJson, memo,
                    completedAt != null ? Timestamp.valueOf(completedAt) : null,
                    Timestamp.valueOf(statusChangedAt), false,
                    Timestamp.valueOf(now.minusDays(rng.nextInt(60))),
                    Timestamp.valueOf(now.minusDays(rng.nextInt(5))),
                    0L
            });

            if (batch.size() >= batchSize) {
                insertWorkItemBatch(batch);
                batch.clear();
                if ((i + 1) % 10000 == 0) {
                    log.info("Generated {}/{} work items...", i + 1, totalCount);
                }
            }
        }

        if (!batch.isEmpty()) {
            insertWorkItemBatch(batch);
        }

        log.info("Generated {} work items", totalCount);

        // Fetch all work item IDs
        List<Long> workItemIds = new ArrayList<>();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT id FROM work_item ORDER BY id");
        for (var row : rows) {
            workItemIds.add((Long) row.get("id"));
        }
        return workItemIds;
    }

    private void insertWorkItemBatch(List<Object[]> batch) {
        jdbcTemplate.batchUpdate("""
            INSERT INTO work_item (client_id, client_name, biz_no, client_tier, type, status, assignee,
                due_date, priority, tax_type, tax_year, tags, memo, completed_at,
                status_changed_at, deleted, created_at, updated_at, version)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, batch);
    }

    private void generateHistory(List<Long> workItemIds) {
        Random rng = new Random(123);
        int historyPerItem = 33;
        int batchSize = 5000;
        int totalHistory = workItemIds.size() * historyPerItem;
        List<Object[]> batch = new ArrayList<>(batchSize);
        int count = 0;

        log.info("Generating {} history records ({} items x {} each)...", totalHistory, workItemIds.size(), historyPerItem);

        for (Long workItemId : workItemIds) {
            LocalDateTime baseTime = LocalDateTime.now().minusDays(90);

            for (int h = 0; h < historyPerItem; h++) {
                String field = HISTORY_FIELDS[rng.nextInt(HISTORY_FIELDS.length)];
                String oldValue;
                String newValue;
                String changedBy = ASSIGNEES[rng.nextInt(ASSIGNEES.length)];
                LocalDateTime changedAt = baseTime.plusMinutes(h * 30L + rng.nextInt(20));

                switch (field) {
                    case "status" -> {
                        oldValue = STATUS_VALUES[rng.nextInt(STATUS_VALUES.length)];
                        newValue = STATUS_VALUES[rng.nextInt(STATUS_VALUES.length)];
                    }
                    case "assignee" -> {
                        oldValue = ASSIGNEES[rng.nextInt(ASSIGNEES.length)];
                        newValue = ASSIGNEES[rng.nextInt(ASSIGNEES.length)];
                    }
                    case "priority" -> {
                        oldValue = PRIORITY_VALUES[rng.nextInt(PRIORITY_VALUES.length)];
                        newValue = PRIORITY_VALUES[rng.nextInt(PRIORITY_VALUES.length)];
                    }
                    case "dueDate" -> {
                        oldValue = LocalDate.of(2026, 1 + rng.nextInt(5), 1 + rng.nextInt(28)).toString();
                        newValue = LocalDate.of(2026, 1 + rng.nextInt(5), 1 + rng.nextInt(28)).toString();
                    }
                    case "memo" -> {
                        oldValue = "이전 메모 " + h;
                        newValue = "수정 메모 " + h;
                    }
                    case "taxType" -> {
                        oldValue = TAX_TYPES[rng.nextInt(TAX_TYPES.length)];
                        newValue = TAX_TYPES[rng.nextInt(TAX_TYPES.length)];
                    }
                    default -> {
                        oldValue = "old_" + h;
                        newValue = "new_" + h;
                    }
                }

                batch.add(new Object[]{
                        workItemId, field, oldValue, newValue, changedBy,
                        Timestamp.valueOf(changedAt), null
                });

                if (batch.size() >= batchSize) {
                    insertHistoryBatch(batch);
                    batch.clear();
                    count += batchSize;
                    if (count % 500000 == 0) {
                        log.info("Generated {}/{} history records...", count, totalHistory);
                    }
                }
            }
        }

        if (!batch.isEmpty()) {
            count += batch.size();
            insertHistoryBatch(batch);
        }

        log.info("Generated {} history records", count);
    }

    private void insertHistoryBatch(List<Object[]> batch) {
        jdbcTemplate.batchUpdate("""
            INSERT INTO field_change_log (work_item_id, field_name, old_value, new_value, changed_by, changed_at, change_reason)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """, batch);
    }

    private WorkStatus randomStatus(Random rng) {
        double p = rng.nextDouble();
        if (p < 0.15) return WorkStatus.TODO;
        if (p < 0.40) return WorkStatus.IN_PROGRESS;
        if (p < 0.85) return WorkStatus.DONE;
        return WorkStatus.HOLD;
    }

    private List<String> randomTags(Random rng, ClientTier tier) {
        List<String> tags = new ArrayList<>();
        if (tier == ClientTier.VIP) tags.add("VIP");
        int extraTags = rng.nextInt(3);
        for (int i = 0; i < extraTags; i++) {
            String tag = TAG_POOL[rng.nextInt(TAG_POOL.length)];
            if (!tags.contains(tag)) tags.add(tag);
        }
        return tags;
    }
}
