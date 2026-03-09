package com.taxworkbench.application.port.in;

import com.taxworkbench.application.port.out.WorkItemRepository.WorkItemFilter;

import java.io.OutputStream;
import java.util.List;

public interface ExportUseCase {

    void exportToCsv(WorkItemFilter filter, List<String> columns, OutputStream outputStream);
}
