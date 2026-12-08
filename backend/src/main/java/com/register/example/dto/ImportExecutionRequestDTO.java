package com.register.example.dto;

import lombok.Getter;
import lombok.Setter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Getter
@Setter
public class ImportExecutionRequestDTO {
    private String fileName;
    private String fileType; // EXCEL, CSV
    private Long fileSize;
    private List<Map<String, String>> rows = new ArrayList<>();
    private Map<String, String> columnMapping = new HashMap<>();
    private ImportOptionsDTO options = new ImportOptionsDTO();

    public ImportExecutionRequestDTO() {}
}
