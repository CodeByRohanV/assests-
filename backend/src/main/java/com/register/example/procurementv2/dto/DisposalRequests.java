package com.register.example.procurementv2.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public class DisposalRequests {

    public static class CommentRequest {
        private String comment;

        public String getComment() {
            return comment;
        }

        public void setComment(String comment) {
            this.comment = comment;
        }
    }

    public static class RecordSaleRequest {
        private String buyerName;
        private BigDecimal actualSaleProceeds;
        private LocalDate disposalDate;
        private String saleDocumentUrl;

        public String getBuyerName() {
            return buyerName;
        }

        public void setBuyerName(String buyerName) {
            this.buyerName = buyerName;
        }

        public BigDecimal getActualSaleProceeds() {
            return actualSaleProceeds;
        }

        public void setActualSaleProceeds(BigDecimal actualSaleProceeds) {
            this.actualSaleProceeds = actualSaleProceeds;
        }

        public LocalDate getDisposalDate() {
            return disposalDate;
        }

        public void setDisposalDate(LocalDate disposalDate) {
            this.disposalDate = disposalDate;
        }

        public String getSaleDocumentUrl() {
            return saleDocumentUrl;
        }

        public void setSaleDocumentUrl(String saleDocumentUrl) {
            this.saleDocumentUrl = saleDocumentUrl;
        }
    }

    public static class WipeCertRequest {
        private Long lineId;
        private Long assetId;
        private String certificateNumber;
        private String fileName;
        private String fileUrl;
        private String certifiedBy;
        private LocalDate certifiedDate;

        public Long getLineId() {
            return lineId;
        }

        public void setLineId(Long lineId) {
            this.lineId = lineId;
        }

        public Long getAssetId() {
            return assetId;
        }

        public void setAssetId(Long assetId) {
            this.assetId = assetId;
        }

        public String getCertificateNumber() {
            return certificateNumber;
        }

        public void setCertificateNumber(String certificateNumber) {
            this.certificateNumber = certificateNumber;
        }

        public String getFileName() {
            return fileName;
        }

        public void setFileName(String fileName) {
            this.fileName = fileName;
        }

        public String getFileUrl() {
            return fileUrl;
        }

        public void setFileUrl(String fileUrl) {
            this.fileUrl = fileUrl;
        }

        public String getCertifiedBy() {
            return certifiedBy;
        }

        public void setCertifiedBy(String certifiedBy) {
            this.certifiedBy = certifiedBy;
        }

        public LocalDate getCertifiedDate() {
            return certifiedDate;
        }

        public void setCertifiedDate(LocalDate certifiedDate) {
            this.certifiedDate = certifiedDate;
        }
    }
}
