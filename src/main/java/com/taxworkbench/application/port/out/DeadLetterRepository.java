package com.taxworkbench.application.port.out;

import com.taxworkbench.domain.deadletter.DeadLetter;

import java.util.List;

public interface DeadLetterRepository {

    void save(String eventType, String payload, String failureReason);

    List<DeadLetter> findAll();

    void deleteById(Long id);
}
