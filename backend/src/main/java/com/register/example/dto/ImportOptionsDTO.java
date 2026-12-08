package com.register.example.dto;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class ImportOptionsDTO {
    private boolean autoGenerateAssetTag = true;
    private boolean updateExistingBySerial = false;
    private boolean skipInvalidRows = true;

    public ImportOptionsDTO() {}

    public ImportOptionsDTO(boolean autoGenerateAssetTag, boolean updateExistingBySerial, boolean skipInvalidRows) {
        this.autoGenerateAssetTag = autoGenerateAssetTag;
        this.updateExistingBySerial = updateExistingBySerial;
        this.skipInvalidRows = skipInvalidRows;
    }
}
