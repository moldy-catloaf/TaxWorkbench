package com.taxworkbench.adapter.in.web;

import com.taxworkbench.application.port.out.DeadLetterRepository;
import com.taxworkbench.domain.deadletter.DeadLetter;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/dead-letters")
public class DeadLetterController {

    private final DeadLetterRepository deadLetterRepository;

    public DeadLetterController(DeadLetterRepository deadLetterRepository) {
        this.deadLetterRepository = deadLetterRepository;
    }

    @GetMapping
    public ResponseEntity<List<DeadLetterResponse>> getAll() {
        return ResponseEntity.ok(
                deadLetterRepository.findAll().stream().map(DeadLetterResponse::from).toList()
        );
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        deadLetterRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    public record DeadLetterResponse(
            Long id,
            String eventType,
            String payload,
            String failureReason,
            LocalDateTime createdAt,
            boolean resolved,
            LocalDateTime resolvedAt
    ) {
        public static DeadLetterResponse from(DeadLetter domain) {
            return new DeadLetterResponse(
                    domain.getId(),
                    domain.getEventType(),
                    domain.getPayload(),
                    domain.getFailureReason(),
                    domain.getCreatedAt(),
                    domain.isResolved(),
                    domain.getResolvedAt()
            );
        }
    }
}
