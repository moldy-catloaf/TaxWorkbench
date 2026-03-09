package com.taxworkbench.adapter.in.web.advice;

import com.taxworkbench.application.service.StreamingExportService.ExportLimitExceededException;
import com.taxworkbench.domain.exception.OptimisticLockConflictException;
import jakarta.validation.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.net.URI;
import java.util.Map;
import java.util.stream.Collectors;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    public ProblemDetail handleJpaOptimisticLock(ObjectOptimisticLockingFailureException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setType(URI.create("/errors/optimistic-lock-conflict"));
        problem.setTitle("데이터 충돌이 발생했습니다");
        if (ex.getIdentifier() != null) {
            problem.setProperty("entityId", ex.getIdentifier());
        }
        return problem;
    }

    @ExceptionHandler(OptimisticLockConflictException.class)
    public ProblemDetail handleOptimisticLockConflict(OptimisticLockConflictException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setType(URI.create("/errors/optimistic-lock-conflict"));
        problem.setTitle("데이터 충돌이 발생했습니다");
        problem.setProperty("entityId", ex.getEntityId());
        problem.setProperty("expectedVersion", ex.getExpectedVersion());
        problem.setProperty("actualVersion", ex.getActualVersion());
        return problem;
    }

    @ExceptionHandler(IllegalStateException.class)
    public ProblemDetail handleIllegalState(IllegalStateException ex) {
        String message = ex.getMessage();
        ProblemDetail problem;

        if (message != null && message.contains("INACTIVE")) {
            problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, message);
            problem.setType(URI.create("/errors/inactive-client"));
            problem.setTitle("INACTIVE 고객에 업무 생성 불가");
        } else if (message != null && message.contains("VIP")) {
            problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, message);
            problem.setType(URI.create("/errors/vip-assignee-required"));
            problem.setTitle("VIP 고객 업무에 담당자 필수");
        } else {
            problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, message);
            problem.setType(URI.create("/errors/business-rule-violation"));
            problem.setTitle("비즈니스 규칙 위반");
        }
        return problem;
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ProblemDetail handleIllegalArgument(IllegalArgumentException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, ex.getMessage());
        if (ex.getMessage() != null && ex.getMessage().contains("not found")) {
            problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
            problem.setType(URI.create("/errors/not-found"));
            problem.setTitle("리소스를 찾을 수 없습니다");
        } else if (ex.getMessage() != null && ex.getMessage().contains("business registration")) {
            problem.setType(URI.create("/errors/invalid-biz-no"));
            problem.setTitle("잘못된 사업자등록번호 형식");
        } else {
            problem.setType(URI.create("/errors/validation-failed"));
            problem.setTitle("입력값 검증 실패");
        }
        return problem;
    }

    @ExceptionHandler(ExportLimitExceededException.class)
    public ProblemDetail handleExportLimit(ExportLimitExceededException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, ex.getMessage());
        problem.setType(URI.create("/errors/export-limit-exceeded"));
        problem.setTitle("동시 내보내기 제한 초과");
        return problem;
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail handleMethodArgumentNotValid(MethodArgumentNotValidException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "입력값 검증에 실패했습니다.");
        problem.setType(URI.create("/errors/validation-failed"));
        problem.setTitle("입력값 검증 실패");

        Map<String, String> fieldErrors = ex.getBindingResult().getFieldErrors().stream()
                .collect(Collectors.toMap(
                        fe -> fe.getField(),
                        fe -> fe.getDefaultMessage() != null ? fe.getDefaultMessage() : "유효하지 않은 값",
                        (msg1, msg2) -> msg1 + "; " + msg2
                ));
        problem.setProperty("fieldErrors", fieldErrors);
        return problem;
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ProblemDetail handleConstraintViolation(ConstraintViolationException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "요청 파라미터 검증에 실패했습니다.");
        problem.setType(URI.create("/errors/constraint-violation"));
        problem.setTitle("파라미터 검증 실패");

        Map<String, String> violations = ex.getConstraintViolations().stream()
                .collect(Collectors.toMap(
                        v -> {
                            String path = v.getPropertyPath().toString();
                            int dot = path.lastIndexOf('.');
                            return dot >= 0 ? path.substring(dot + 1) : path;
                        },
                        v -> v.getMessage(),
                        (msg1, msg2) -> msg1 + "; " + msg2
                ));
        problem.setProperty("violations", violations);
        return problem;
    }

    @ExceptionHandler(Exception.class)
    public ProblemDetail handleGeneral(Exception ex) {
        log.error("Unhandled exception", ex);
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR, "서버 내부 오류가 발생했습니다.");
        problem.setType(URI.create("/errors/internal"));
        problem.setTitle("서버 오류");
        return problem;
    }
}
