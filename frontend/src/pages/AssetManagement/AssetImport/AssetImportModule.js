import React, { useState, useRef, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
    FiUploadCloud,
    FiFileText,
    FiCheck,
    FiAlertTriangle,
    FiX,
    FiArrowRight,
    FiArrowLeft,
    FiDownload,
    FiRefreshCw,
    FiClock,
    FiLayers,
    FiCheckCircle,
    FiExternalLink,
    FiSearch
} from 'react-icons/fi';
import api from '../../../api';
import './AssetImport.css';

export const formatColumnHeader = (header) => {
    if (!header) return '';
    return String(header)
        .trim()
        .replace(/[_-]+/g, ' ')
        .replace(/(?:^|\s)([a-z])/g, (m) => m.toUpperCase());
};

const STEPS = [
    { num: 1, id: 'UPLOAD', label: 'Upload file', sublabel: 'XLSX spreadsheet' },
    { num: 2, id: 'MAP', label: 'Map columns', sublabel: 'Match to asset fields' },
    { num: 3, id: 'VALIDATE', label: 'Validate', sublabel: 'Fix warnings and errors' },
    { num: 4, id: 'REVIEW', label: 'Review & Confirm', sublabel: 'Review before importing' },
    { num: 5, id: 'RESULT', label: 'Import', sublabel: 'Create or update assets' }
];

const TARGET_FIELDS = [
    { key: 'Category', label: 'Category', group: 'Required Asset Fields', mandatory: true },
    { key: 'Asset Model Name', label: 'Asset Model Name', group: 'Required Asset Fields', mandatory: true },
    { key: 'Configurations', label: 'Configurations', group: 'Required Asset Fields', mandatory: true },
    { key: 'Serial Number', label: 'Serial Number', group: 'Required Asset Fields', mandatory: true },
    { key: 'Location', label: 'Location', group: 'Required Asset Fields', mandatory: true },
    { key: 'Ownership Model', label: 'Ownership Model', group: 'Required Asset Fields', mandatory: true },
    { key: 'Asset Status', label: 'Asset Status', group: 'Required Asset Fields', mandatory: true },
    { key: 'Sub-category', label: 'Sub-Category', group: 'Optional Specifications', mandatory: false },
    { key: 'Price', label: 'Price / Cost', group: 'Optional Specifications', mandatory: false },
    { key: 'Condition', label: 'Condition', group: 'Optional Specifications', mandatory: false },
    { key: 'Vendor', label: 'Vendor / Supplier', group: 'Commercial & Assignment', mandatory: false },
    { key: 'Assign to Employee', label: 'Assign to Employee', group: 'Commercial & Assignment', mandatory: false },
    { key: 'Purchase Date', label: 'Purchase Date', group: 'Commercial & Assignment', mandatory: false },
    { key: 'Warranty Duration', label: 'Warranty Duration (Months)', group: 'Commercial & Assignment', mandatory: false },
    { key: 'Warranty End Date', label: 'Warranty End Date', group: 'Commercial & Assignment', mandatory: false },
    { key: 'Asset Tag', label: 'Asset Tag (Manual ID)', group: 'Commercial & Assignment', mandatory: false }
];

const canonicalKey = (str) => {
    if (!str) return '';
    return str.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
};

const autoMatchHeader = (header) => {
    if (!header) return '';
    const norm = canonicalKey(header);

    if (norm === 'category' || norm === 'assetcategory' || norm === 'assestcategory') return 'Category';
    if (norm === 'subcategory' || norm === 'subcat' || norm === 'subcategory') return 'Sub-category';
    if (norm === 'assetmodelname' || norm === 'assetmodel' || norm === 'model' || norm === 'modelname' || norm === 'assetname' || norm === 'devicemodel') return 'Asset Model Name';
    if (norm === 'configuration' || norm === 'configurations' || norm === 'config' || norm === 'specifications' || norm === 'specs') return 'Configurations';
    if (norm === 'serialnumber' || norm === 'serialno' || norm === 'serial' || norm === 'sn' || norm === 'slno' || norm === 'sl_no') return 'Serial Number';
    if (norm === 'location' || norm === 'assetlocation' || norm === 'site' || norm === 'office' || norm === 'branch') return 'Location';
    if (norm === 'ownershipmodel' || norm === 'ownership' || norm === 'ownermodel' || norm === 'owner') return 'Ownership Model';
    if (norm === 'status' || norm === 'assetstatus' || norm === 'conditionstatus') return 'Asset Status';
    if (norm === 'price' || norm === 'cost' || norm === 'purchaseprice' || norm === 'assetprice' || norm === 'amount') return 'Price';
    if (norm === 'condition' || norm === 'conditionatstock' || norm === 'assetcondition') return 'Condition';
    if (norm === 'vendor' || norm === 'supplier' || norm === 'vendorname' || norm === 'suppliername') return 'Vendor';
    if (norm === 'assigntoemployee' || norm === 'assignedto' || norm === 'employee' || norm === 'custodian' || norm === 'empid' || norm === 'employeeid' || norm === 'holder') return 'Assign to Employee';
    if (norm === 'purchasedate' || norm === 'buydate' || norm === 'invoicedate' || norm === 'podate' || norm === 'allocateddate' || norm === 'allocationdate') return 'Purchase Date';
    if (norm === 'warrantyduration' || norm === 'warranty' || norm === 'warrantymonths') return 'Warranty Duration';
    if (norm === 'warrantyenddate' || norm === 'warrantyexpiry' || norm === 'warrantyexpirydate' || norm === 'expirydate') return 'Warranty End Date';
    if (norm === 'assettag' || norm === 'tag' || norm === 'assetid' || norm === 'internalid') return 'Asset Tag';
    if (norm === 'sino' || norm === 'slno' || norm === 'srno' || norm === 'index' || norm === 'empname' || norm === 'employeename') return 'SKIP';

    return '';
};

const AssetImportModule = () => {
    const navigate = useNavigate();

    // 5-Step Disciplined Navigation State
    const [currentStep, setCurrentStep] = useState(1);

    // File & Data States (Step 1)
    const [file, setFile] = useState(null);
    const [fileName, setFileName] = useState('');
    const [fileSize, setFileSize] = useState(0);
    const [fileType, setFileType] = useState('');
    const [sheets, setSheets] = useState([]);
    const [selectedSheet, setSelectedSheet] = useState('');
    const [parsedData, setParsedData] = useState([]);
    const [headers, setHeaders] = useState([]);
    const [sampleValues, setSampleValues] = useState({});
    const [isParsing, setIsParsing] = useState(false);
    const [uploadError, setUploadError] = useState('');
    const [workbookRef, setWorkbookRef] = useState(null);
    const fileInputRef = useRef(null);

    // Search filter for Step 1 preview
    const [previewSearch, setPreviewSearch] = useState('');

    // Mapping States (Step 2)
    const [columnMapping, setColumnMapping] = useState({});
    const [defaultValues, setDefaultValues] = useState({
        ownershipModel: 'Company Owned',
        location: 'Headquarters',
        status: 'In_Stock'
    });

    // Validation States (Step 3)
    const [isValidating, setIsValidating] = useState(false);
    const [validationResult, setValidationResult] = useState(null);
    const [valFilter, setValFilter] = useState('ALL');
    const [valSearch, setValSearch] = useState('');
    const [categoryTree, setCategoryTree] = useState([]);
    const [valueResolutionMap, setValueResolutionMap] = useState({});

    useEffect(() => {
        const fetchCategoryTree = async () => {
            try {
                const res = await api.get('/assets/categories/tree');
                const cats = Array.isArray(res.data?.categories) ? res.data.categories : [];
                setCategoryTree(cats.filter(c => c.name && c.name.toLowerCase() !== 'uncategorized'));
            } catch (err) {
                console.warn('Could not load category tree for import resolution:', err);
            }
        };
        fetchCategoryTree();
    }, []);

    // Review & Execution States (Step 4 & 5)
    const [options, setOptions] = useState({
        autoGenerateAssetTag: true,
        updateExistingBySerial: false,
        skipInvalidRows: true
    });
    const [reviewTab, setReviewTab] = useState('CREATE');
    const [isExecuting, setIsExecuting] = useState(false);
    const [executionResult, setExecutionResult] = useState(null);

    // ─────────────────────────────────────────────────────────────────────────────
    // File Parsing & Data Extraction (Step 1)
    // ─────────────────────────────────────────────────────────────────────────────

    const processFile = (selectedFile) => {
        setUploadError('');
        if (!selectedFile) return;

        const name = selectedFile.name || '';
        const ext = name.substring(name.lastIndexOf('.')).toLowerCase();
        if (!['.xlsx', '.xls', '.csv'].includes(ext)) {
            setUploadError('Invalid file format. Please upload an Excel (.xlsx, .xls) or CSV (.csv) file.');
            return;
        }

        if (selectedFile.size > 25 * 1024 * 1024) {
            setUploadError('File is too large. Maximum supported file size is 25 MB.');
            return;
        }

        setFile(selectedFile);
        setFileName(selectedFile.name);
        setFileSize(selectedFile.size);
        setFileType(ext.includes('csv') ? 'CSV' : 'EXCEL');
        setIsParsing(true);

        const reader = new FileReader();
        reader.readAsArrayBuffer(selectedFile);
        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const wb = XLSX.read(data, { type: 'array', cellDates: true, dateNF: 'yyyy-mm-dd' });
                handleWorkbookLoaded(wb, selectedFile.name);
            } catch (err) {
                setUploadError('Failed to parse spreadsheet file: ' + err.message);
                setIsParsing(false);
            }
        };
    };

    const handleWorkbookLoaded = (wb, fName) => {
        setWorkbookRef(wb);
        const sheetNames = wb.SheetNames || [];
        if (sheetNames.length === 0) {
            setUploadError('Uploaded file does not contain any readable sheets or data tables.');
            setIsParsing(false);
            return;
        }

        setSheets(sheetNames);
        const firstSheet = sheetNames[0];
        setSelectedSheet(firstSheet);
        extractSheetData(wb, firstSheet);
    };

    const extractSheetData = (wb, sheetName) => {
        try {
            const ws = wb.Sheets[sheetName];
            if (!ws) {
                setUploadError(`Could not find sheet "${sheetName}".`);
                setIsParsing(false);
                return;
            }

            const rawJson = XLSX.utils.sheet_to_json(ws, { defval: '', raw: false, dateNF: 'yyyy-mm-dd' });

            // Filter out empty rows
            const cleanRows = rawJson.filter(row => {
                return Object.values(row).some(v => v !== null && v !== undefined && String(v).trim().length > 0);
            });

            if (cleanRows.length === 0) {
                setUploadError('The selected sheet does not contain any data rows. Ensure your spreadsheet has headers and data.');
                setIsParsing(false);
                return;
            }

            // Detect headers
            const rawHeaders = Object.keys(cleanRows[0] || {});
            const cleanHeaders = rawHeaders.filter(h => h && h.trim().length > 0 && !h.startsWith('__EMPTY'));

            if (cleanHeaders.length === 0) {
                setUploadError('No valid column headers found in sheet.');
                setIsParsing(false);
                return;
            }

            // Extract sample values for each column
            const samples = {};
            cleanHeaders.forEach(h => {
                const vals = [];
                for (let r = 0; r < Math.min(cleanRows.length, 5); r++) {
                    const v = cleanRows[r][h];
                    if (v !== undefined && v !== null && String(v).trim().length > 0) {
                        vals.push(String(v).trim());
                    }
                }
                samples[h] = vals.slice(0, 3);
            });

            // Auto-match compatible column names
            const initialMapping = {};
            cleanHeaders.forEach(h => {
                const autoTarget = autoMatchHeader(h);
                if (autoTarget) {
                    initialMapping[h] = autoTarget;
                }
            });

            setHeaders(cleanHeaders);
            setParsedData(cleanRows);
            setSampleValues(samples);
            setColumnMapping(initialMapping);
            setIsParsing(false);
            setCurrentStep(1);
        } catch (err) {
            setUploadError('Error extracting sheet data: ' + err.message);
            setIsParsing(false);
        }
    };

    const handleSheetChange = (sheetName) => {
        setSelectedSheet(sheetName);
        if (workbookRef) {
            extractSheetData(workbookRef, sheetName);
        }
    };

    const formatFileSize = (bytes) => {
        if (!bytes || bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    };

    const generateClientTemplate = (format = 'xlsx') => {
        const sampleHeaders = [
            'Category',
            'Sub-Category',
            'Asset Model Name',
            'Configurations',
            'Serial Number',
            'Location',
            'Ownership Model',
            'Vendor',
            'Asset Status',
            'Price',
            'Purchase Date',
            'Warranty Duration',
            'Warranty End Date'
        ];

        const sampleRows = [
            {
                'Category': 'Laptop',
                'Sub-Category': 'Ultrabook',
                'Asset Model Name': 'ThinkPad X1 Carbon Gen 11',
                'Configurations': 'Intel Core i7 13th Gen, 32GB RAM, 1TB NVMe SSD',
                'Serial Number': 'LEN-TP-2026-001',
                'Location': 'Headquarters',
                'Ownership Model': 'Company Owned',
                'Vendor': 'Lenovo Enterprise',
                'Asset Status': 'In_Stock',
                'Price': 145000,
                'Purchase Date': '2026-01-15',
                'Warranty Duration': '36 Months',
                'Warranty End Date': '2029-01-15'
            },
            {
                'Category': 'Monitor',
                'Sub-Category': '4K Display',
                'Asset Model Name': 'Dell UltraSharp U2723QE',
                'Configurations': '27-inch 4K IPS, USB-C 90W Hub, Color Calibrated',
                'Serial Number': 'DEL-MON-2026-002',
                'Location': 'Headquarters',
                'Ownership Model': 'Company Owned',
                'Vendor': 'Dell Technologies',
                'Asset Status': 'In_Stock',
                'Price': 52000,
                'Purchase Date': '2026-02-10',
                'Warranty Duration': '36 Months',
                'Warranty End Date': '2029-02-10'
            }
        ];

        const ws = XLSX.utils.json_to_sheet(sampleRows, { header: sampleHeaders });
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Asset_Import_Template');

        if (format === 'csv') {
            XLSX.writeFile(wb, 'asset_import_template.csv', { bookType: 'csv' });
        } else {
            XLSX.writeFile(wb, 'asset_import_template.xlsx', { bookType: 'xlsx' });
        }
    };

    const downloadTemplate = async (format = 'xlsx') => {
        try {
            const res = await api.get(`/assets/import/template?format=${format}`, { responseType: 'blob' });
            const blob = new Blob([res.data]);
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `asset_import_template.${format}`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
        } catch (err) {
            console.warn('API template download fallback to client generation:', err);
            generateClientTemplate(format);
        }
    };

    // ─────────────────────────────────────────────────────────────────────────────
    // Mapping Logic (Step 2)
    // ─────────────────────────────────────────────────────────────────────────────

    const handleMappingChange = (fileHeader, targetField) => {
        setColumnMapping(prev => ({
            ...prev,
            [fileHeader]: targetField
        }));
    };

    const getMappedTargets = () => new Set(Object.values(columnMapping).filter(v => v && v !== 'SKIP'));

    const getUnmappedMandatoryFields = () => {
        const mappedTargets = getMappedTargets();
        return TARGET_FIELDS.filter(f => {
            if (!f.mandatory) return false;
            if (f.key === 'Ownership Model' && defaultValues.ownershipModel) return false;
            if (f.key === 'Location' && defaultValues.location) return false;
            if (f.key === 'Asset Status' && defaultValues.status) return false;
            return !mappedTargets.has(f.key);
        });
    };

    const prepareRowsForBackend = (sourceRows = parsedData) => {
        const mappedTargets = getMappedTargets();
        const hasOwnershipMapped = mappedTargets.has('Ownership Model');
        const hasLocationMapped = mappedTargets.has('Location');
        const hasStatusMapped = mappedTargets.has('Asset Status');

        return sourceRows.map(row => {
            const copy = { ...row };
            if (!hasOwnershipMapped && defaultValues.ownershipModel) {
                copy['Ownership Model'] = defaultValues.ownershipModel;
            }
            if (!hasLocationMapped && defaultValues.location) {
                copy['Location'] = defaultValues.location;
            }
            if (!hasStatusMapped && defaultValues.status) {
                copy['Asset Status'] = defaultValues.status;
            }
            return copy;
        });
    };

    // ─────────────────────────────────────────────────────────────────────────────
    // Validation & Execution Handlers (Step 3 & 4)
    // ─────────────────────────────────────────────────────────────────────────────

    const computeUnmatchedCategoryPairs = (rows, tree) => {
        if (!Array.isArray(rows) || !Array.isArray(tree) || tree.length === 0) return [];
        const pairMap = new Map();

        rows.forEach(r => {
            const data = r.mappedData || {};
            const rawCat = (data['Category'] || '').trim();
            const rawSub = (data['Sub-category'] || '').trim();
            if (!rawCat) return;

            const topMatch = tree.find(c => (c.name || '').trim().toLowerCase() === rawCat.toLowerCase());
            if (topMatch) {
                if (rawSub) {
                    const subExists = (topMatch.subCategories || []).some(
                        s => (s.name || '').trim().toLowerCase() === rawSub.toLowerCase()
                    );
                    if (!subExists) {
                        const key = `${rawCat}|||${rawSub}`;
                        if (!pairMap.has(key)) {
                            pairMap.set(key, {
                                key,
                                rawCat,
                                rawSub,
                                count: 1,
                                reason: `Sub-Category "${rawSub}" is not under "${topMatch.name}"`,
                                suggestedCat: topMatch.name,
                                suggestedSub: ''
                            });
                        } else {
                            pairMap.get(key).count += 1;
                        }
                    }
                }
                return;
            }

            // Check if rawCat actually matches a known Sub-Category in the tree
            let foundParent = null;
            let foundSub = null;
            for (const parent of tree) {
                const sub = (parent.subCategories || []).find(
                    s => (s.name || '').trim().toLowerCase() === rawCat.toLowerCase()
                );
                if (sub) {
                    foundParent = parent;
                    foundSub = sub;
                    break;
                }
            }

            const key = `${rawCat}|||${rawSub}`;
            if (!pairMap.has(key)) {
                pairMap.set(key, {
                    key,
                    rawCat,
                    rawSub,
                    count: 1,
                    reason: foundParent
                        ? `"${rawCat}" is a Sub-Category under "${foundParent.name}"`
                        : `"${rawCat}" is not a registered Category`,
                    suggestedCat: foundParent ? foundParent.name : '',
                    suggestedSub: foundSub ? foundSub.name : rawSub
                });
            } else {
                pairMap.get(key).count += 1;
            }
        });

        return Array.from(pairMap.values());
    };

    const runValidation = async (overrideRows = null, overrideMapping = null) => {
        setIsValidating(true);
        setUploadError('');
        try {
            const currentUserId = sessionStorage.getItem("employeeId") || "ADMIN";
            const activeMapping = overrideMapping || columnMapping;
            const processedRows = prepareRowsForBackend(overrideRows || parsedData);
            const payload = {
                fileName,
                rows: processedRows,
                columnMapping: activeMapping,
                options
            };

            const res = await api.post(`/assets/import/validate?userId=${encodeURIComponent(currentUserId)}`, payload);
            setValidationResult(res.data);

            const pairs = computeUnmatchedCategoryPairs(res.data?.rowValidations || [], categoryTree);
            const initialResolutions = {};
            pairs.forEach(p => {
                initialResolutions[p.key] = {
                    targetCategory: p.suggestedCat || '',
                    targetSubCategory: p.suggestedSub || ''
                };
            });
            setValueResolutionMap(initialResolutions);
            setCurrentStep(3);
        } catch (err) {
            alert('Validation error: ' + (err.response?.data?.message || err.message));
        } finally {
            setIsValidating(false);
        }
    };

    const applyCategoryValueMappings = async () => {
        const catHeader = Object.keys(columnMapping).find(h => columnMapping[h] === 'Category') || 'Category';
        let subCatHeader = Object.keys(columnMapping).find(h => columnMapping[h] === 'Sub-category');
        let nextMapping = columnMapping;

        if (!subCatHeader) {
            subCatHeader = 'Sub-category';
            nextMapping = { ...columnMapping, [subCatHeader]: 'Sub-category' };
            setColumnMapping(nextMapping);
        }

        const updatedRows = parsedData.map(row => {
            const rawCat = String(row[catHeader] || '').trim();
            const rawSub = String(row[subCatHeader] || '').trim();
            const key = `${rawCat}|||${rawSub}`;
            const resolution = valueResolutionMap[key];
            if (!resolution || !resolution.targetCategory) return row;

            return {
                ...row,
                [catHeader]: resolution.targetCategory,
                [subCatHeader]: resolution.targetSubCategory !== undefined ? resolution.targetSubCategory : rawSub
            };
        });

        setParsedData(updatedRows);
        await runValidation(updatedRows, nextMapping);
    };

    const exportValidationReport = () => {
        if (!validationResult || !validationResult.rowValidations) return;
        const csvRows = [];
        csvRows.push(['Row Number', 'Serial Number', 'Category', 'Model', 'Status', 'Action', 'Diagnostics']);
        validationResult.rowValidations.forEach(r => {
            const data = r.mappedData || {};
            const issues = [...(r.errors || []), ...(r.warnings || [])].join('; ');
            csvRows.push([
                r.rowNumber,
                `"${(data['Serial Number'] || '').replace(/"/g, '""')}"`,
                `"${(data['Category'] || '').replace(/"/g, '""')}"`,
                `"${(data['Asset Model Name'] || '').replace(/"/g, '""')}"`,
                r.status,
                r.willUpdate ? 'UPDATE' : r.status === 'ERROR' ? 'FAIL' : 'CREATE',
                `"${issues.replace(/"/g, '""')}"`
            ]);
        });
        const csvContent = "data:text/csv;charset=utf-8," + csvRows.map(e => e.join(",")).join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `validation_report_${fileName || 'spreadsheet'}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const executeImport = async () => {
        setIsExecuting(true);
        try {
            const currentUserId = sessionStorage.getItem("employeeId") || "ADMIN";
            const processedRows = prepareRowsForBackend();
            const payload = {
                fileName,
                fileType,
                fileSize,
                rows: processedRows,
                columnMapping,
                options
            };

            const res = await api.post(`/assets/import/execute?userId=${encodeURIComponent(currentUserId)}`, payload);
            setExecutionResult(res.data);
            setCurrentStep(5);
        } catch (err) {
            alert('Import execution failed: ' + (err.response?.data?.message || err.message));
        } finally {
            setIsExecuting(false);
        }
    };

    const downloadErrorReport = () => {
        if (!executionResult || !executionResult.errors || executionResult.errors.length === 0) return;
        const csvRows = [];
        csvRows.push(['Row Number', 'Serial Number', 'Action Taken', 'Failure Reason']);
        executionResult.errors.forEach(err => {
            csvRows.push([
                err.rowNumber || '',
                `"${(err.serialNumber || '').replace(/"/g, '""')}"`,
                err.action || '',
                `"${(err.reason || '').replace(/"/g, '""')}"`
            ]);
        });
        const csvContent = "data:text/csv;charset=utf-8," + csvRows.map(e => e.join(",")).join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `import_error_report_${executionResult.batchId || 'batch'}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const resetWizard = () => {
        setCurrentStep(1);
        setFile(null);
        setFileName('');
        setFileSize(0);
        setFileType('');
        setSheets([]);
        setSelectedSheet('');
        setParsedData([]);
        setHeaders([]);
        setSampleValues({});
        setColumnMapping({});
        setValidationResult(null);
        setExecutionResult(null);
        setUploadError('');
        setPreviewSearch('');
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    // Filter preview rows
    const displayedPreviewRows = useMemo(() => {
        if (!previewSearch.trim()) return parsedData;
        const term = previewSearch.toLowerCase();
        return parsedData.filter(row => {
            return Object.values(row).some(v => String(v || '').toLowerCase().includes(term));
        });
    }, [parsedData, previewSearch]);

    // Filter validation rows
    const filteredValRows = (validationResult?.rowValidations || []).filter(r => {
        if (valFilter !== 'ALL' && r.status !== valFilter) return false;
        if (!valSearch.trim()) return true;
        const term = valSearch.toLowerCase();
        const data = r.mappedData || {};
        const serial = (data['Serial Number'] || '').toLowerCase();
        const model = (data['Asset Model Name'] || '').toLowerCase();
        const category = (data['Category'] || '').toLowerCase();
        const issues = [...(r.errors || []), ...(r.warnings || [])].join(' ').toLowerCase();
        return serial.includes(term) || model.includes(term) || category.includes(term) || issues.includes(term);
    });

    const unmatchedCategoryPairs = useMemo(
        () => computeUnmatchedCategoryPairs(validationResult?.rowValidations || [], categoryTree),
        [validationResult, categoryTree]
    );

    const mappedColumnsCount = Object.values(columnMapping).filter(v => v && v !== 'SKIP').length;
    const unmappedMandatory = getUnmappedMandatoryFields();

    return (
        <div className="asset-import-container">
            {/* Hidden File Input */}
            <input
                type="file"
                ref={fileInputRef}
                style={{ display: 'none' }}
                accept=".xlsx,.xls,.csv"
                onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                        processFile(e.target.files[0]);
                    }
                    e.target.value = '';
                }}
            />

            {/* Top Header Bar */}
            <div className="asset-import-header">
                <div className="asset-import-title-group">
                    <h1>Import Assets</h1>
                    <p>Bring existing inventories from spreadsheets into the register</p>
                </div>
                <div className="asset-import-header-actions">
                    <button
                        type="button"
                        className="ealm-btn ealm-btn-outline"
                        onClick={() => downloadTemplate('xlsx')}
                        title="Download sample Excel template"
                    >
                        <FiDownload /> Download template
                    </button>
                    <button
                        type="button"
                        className="ealm-btn ealm-btn-outline"
                        onClick={() => navigate('/assets')}
                    >
                        Cancel
                    </button>
                </div>
            </div>

            {/* Step Progression Row: Matching User Reference UI */}
            <div className="asset-step-progress-row">
                {STEPS.map((s, idx) => {
                    const isCompleted = currentStep > s.num;
                    const isActive = currentStep === s.num;
                    const isAccessible = s.num === 1 || (s.num === 2 && file) || (s.num >= 3 && validationResult);

                    return (
                        <React.Fragment key={s.id}>
                            <div
                                className={`asset-step-item ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''} ${isAccessible ? 'clickable' : ''}`}
                                onClick={() => isAccessible && setCurrentStep(s.num)}
                                title={isAccessible ? `Go to Step ${s.num}: ${s.label}` : `Complete previous steps to unlock`}
                            >
                                <div className="asset-step-circle">
                                    {isCompleted ? <FiCheck /> : s.num}
                                </div>
                                <div className="asset-step-text-group">
                                    <span className="asset-step-title">{s.label}</span>
                                    {s.sublabel && <span className="asset-step-sublabel">{s.sublabel}</span>}
                                </div>
                            </div>
                            {idx < STEPS.length - 1 && (
                                <div className={`asset-step-divider-line ${currentStep > s.num ? 'completed' : ''}`} />
                            )}
                        </React.Fragment>
                    );
                })}
            </div>

            {/* Error Notification Banner if any */}
            {uploadError && (
                <div style={{ padding: '10px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', color: '#b91c1c', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    <FiAlertTriangle style={{ flexShrink: 0 }} />
                    <span style={{ flex: 1 }}>{uploadError}</span>
                    <button type="button" onClick={() => setUploadError('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#b91c1c' }}>&times;</button>
                </div>
            )}

            {/* =========================================================================
                STEP 1: UPLOAD & PREVIEW
               ========================================================================= */}
            {currentStep === 1 && !file && !isParsing && (
                <div className="asset-initial-upload-container">
                    <div
                        className="asset-upload-dropzone-large"
                        onClick={() => fileInputRef.current && fileInputRef.current.click()}
                        onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                        onDrop={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                                processFile(e.dataTransfer.files[0]);
                            }
                        }}
                    >
                        <FiUploadCloud className="asset-upload-icon-large" />
                        <div className="asset-upload-title">Choose or Drag & Drop Spreadsheet</div>
                        <div className="asset-upload-subtitle">
                            Supports Microsoft Excel (.xlsx, .xls) and Comma-Separated Values (.csv) up to 25 MB
                        </div>
                        <button
                            type="button"
                            className="ealm-btn ealm-btn-primary"
                            style={{ height: '36px', padding: '0 20px', pointerEvents: 'none' }}
                        >
                            Browse Files
                        </button>
                        <div className="asset-upload-template-hint">
                            <FiFileText style={{ color: '#0d9488' }} />
                            <span>Need the standard template?</span>
                            <button
                                type="button"
                                className="asset-template-link"
                                onClick={(e) => { e.stopPropagation(); downloadTemplate('xlsx'); }}
                            >
                                Excel (.xlsx)
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Parsing State */}
            {isParsing && (
                <div style={{ textAlign: 'center', padding: '60px 0', color: '#475569', flex: 1 }}>
                    <span className="spinner-border spinner-border-sm me-2" role="status" />
                    <strong>Parsing spreadsheet workbook and extracting data rows...</strong>
                </div>
            )}

            {/* STEP 1 WITH FILE LOADED: SPREADSHEET DATA GRID + BOTTOM ACTIVE FILE FOOTER */}
            {currentStep === 1 && file && !isParsing && parsedData.length > 0 && (
                <div className="asset-import-view-container">
                    {/* Table Toolbar */}
                    <div className="asset-table-header-bar">
                        <div className="asset-table-title">
                            Spreadsheet Data Grid (Preview)
                        </div>
                        <div style={{ position: 'relative', width: '260px' }}>
                            <FiSearch style={{ position: 'absolute', left: '10px', top: '9px', color: '#94a3b8' }} />
                            <input
                                type="text"
                                className="form-control"
                                placeholder="Search spreadsheet data..."
                                style={{ height: '32px', paddingLeft: '32px', fontSize: '0.78rem' }}
                                value={previewSearch}
                                onChange={(e) => setPreviewSearch(e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Full Scrollable Table */}
                    <div className="asset-table-wrapper">
                        {(() => {
                            const hasIndexCol = headers.some(h => /^(sl\.?\s*no|si\.?\s*no|s\.?\s*no|#)$/i.test(String(h).trim()));
                            return (
                                <table className="asset-data-table">
                                    <thead>
                                        <tr>
                                            {!hasIndexCol && <th className="asset-row-index">#</th>}
                                            {headers.map(h => (
                                                <th key={h} title={h}>
                                                    {formatColumnHeader(h)}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {displayedPreviewRows.map((row, idx) => (
                                            <tr key={idx}>
                                                {!hasIndexCol && <td className="asset-row-index">#{idx + 1}</td>}
                                                {headers.map(h => (
                                                    <td key={h}>
                                                        {row[h] !== undefined && row[h] !== null && String(row[h]).trim().length > 0 ? (
                                                            String(row[h])
                                                        ) : (
                                                            <span style={{ color: '#cbd5e1' }}>-</span>
                                                        )}
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            );
                        })()}
                    </div>

                    {/* Footer File Bar */}
                    <div className="asset-active-file-bar">
                        <div className="asset-active-file-left">
                            <div className="asset-file-badge-icon">
                                <FiFileText />
                            </div>
                            <span className="asset-file-name-main">{fileName}</span>
                            <span className="asset-file-tag">{parsedData.length} Records</span>
                            <span className="asset-file-tag">{headers.length} Columns</span>
                            <span className="asset-file-tag">{formatFileSize(fileSize)}</span>
                            {sheets.length > 1 && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginLeft: '6px' }}>
                                    <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>Sheet:</span>
                                    <select
                                        value={selectedSheet}
                                        onChange={(e) => handleSheetChange(e.target.value)}
                                        className="form-control"
                                        style={{ height: '30px', fontSize: '0.78rem', width: 'auto', padding: '0 8px' }}
                                    >
                                        {sheets.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                            )}
                        </div>
                        <div className="asset-active-file-right">
                            <button
                                type="button"
                                className="ealm-btn ealm-btn-danger-outline"
                                style={{ height: '32px', fontSize: '0.78rem' }}
                                onClick={() => { setFile(null); setParsedData([]); setHeaders([]); setValidationResult(null); }}
                            >
                                Change File
                            </button>
                            <button
                                type="button"
                                className="ealm-btn ealm-btn-primary"
                                style={{ height: '32px', fontSize: '0.78rem' }}
                                onClick={() => setCurrentStep(2)}
                            >
                                Next: Map Columns <FiArrowRight />
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* =========================================================================
                STEP 2: MAP COLUMNS
               ========================================================================= */}
            {currentStep === 2 && file && !isParsing && parsedData.length > 0 && (
                <div className="asset-import-view-container">
                    {/* Unmapped Mandatory Fields Alert */}
                    {unmappedMandatory.length > 0 && (
                        <div style={{ padding: '8px 14px', background: '#fffbeb', border: '1px solid #fef3c7', borderRadius: '6px', color: '#92400e', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                            <FiAlertTriangle style={{ flexShrink: 0 }} />
                            <span>
                                <strong>Required fields pending mapping: </strong>
                                {unmappedMandatory.map(f => f.label).join(', ')}. Please select matching fields or specify fallback values below.
                            </span>
                        </div>
                    )}

                    {/* Table Header Bar */}
                    <div className="asset-table-header-bar">
                        <div className="asset-table-title">
                            Field Mapping Table
                            <span style={{ fontSize: '0.76rem', fontWeight: 500, color: '#64748b' }}>
                                &bull; {mappedColumnsCount} of {headers.length} columns mapped &bull; Match spreadsheet headers with system asset inventory fields
                            </span>
                        </div>
                    </div>

                    {/* Mapping Table */}
                    <div className="asset-table-wrapper">
                        <table className="asset-mapping-table">
                            <thead>
                                <tr>
                                    <th style={{ width: '26%' }}>Spreadsheet Header</th>
                                    <th style={{ width: '30%' }}>Sample Data</th>
                                    <th style={{ width: '32%' }}>Target Inventory Field</th>
                                    <th style={{ width: '12%', textAlign: 'center' }}>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {headers.map(header => {
                                    const currentTarget = columnMapping[header] || '';
                                    const samples = sampleValues[header] || [];
                                    const targetObj = TARGET_FIELDS.find(f => f.key === currentTarget);
                                    const isRequired = targetObj?.mandatory === true;

                                    return (
                                        <tr key={header}>
                                            <td>
                                                <strong style={{ color: '#0f172a' }}>{formatColumnHeader(header)}</strong>
                                                {header !== formatColumnHeader(header) && (
                                                    <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>raw: {header}</div>
                                                )}
                                            </td>
                                            <td>
                                                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                                                    {samples.length > 0 ? (
                                                        samples.map((s, idx) => (
                                                            <span key={idx} className="asset-sample-pill" title={s}>{s}</span>
                                                        ))
                                                    ) : (
                                                        <span style={{ color: '#94a3b8', fontSize: '0.74rem', fontStyle: 'italic' }}>Empty</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td>
                                                <select
                                                    className="form-control"
                                                    style={{ height: '32px', fontSize: '0.82rem', borderColor: currentTarget ? '#cbd5e1' : '#f59e0b' }}
                                                    value={currentTarget}
                                                    onChange={(e) => handleMappingChange(header, e.target.value)}
                                                >
                                                    <option value="">-- Select Target Field --</option>
                                                    <option value="SKIP">-- Do Not Import (Skip Column) --</option>
                                                    <optgroup label="Required Asset Fields">
                                                        {TARGET_FIELDS.filter(f => f.mandatory).map(f => (
                                                            <option key={f.key} value={f.key}>{f.label} *</option>
                                                        ))}
                                                    </optgroup>
                                                    <optgroup label="Optional Specifications & Commercial">
                                                        {TARGET_FIELDS.filter(f => !f.mandatory).map(f => (
                                                            <option key={f.key} value={f.key}>{f.label}</option>
                                                        ))}
                                                    </optgroup>
                                                </select>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                {currentTarget === 'SKIP' ? (
                                                    <span className="asset-match-badge ignored">Ignored</span>
                                                ) : currentTarget && isRequired ? (
                                                    <span className="asset-match-badge required-mapped"><FiCheck /> Required</span>
                                                ) : currentTarget ? (
                                                    <span className="asset-match-badge optional-mapped"><FiCheck /> Optional</span>
                                                ) : (
                                                    <span className="asset-match-badge required-missing">Unmapped</span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Smart Defaults Strip */}
                    <div className="asset-defaults-card">
                        <div className="asset-defaults-title">
                            <FiLayers /> Default Values for Missing Columns:
                        </div>
                        <div className="asset-defaults-fields">
                            <div className="asset-default-item">
                                <span>Ownership:</span>
                                <select
                                    className="form-control"
                                    style={{ height: '28px', fontSize: '0.78rem', width: 'auto', padding: '0 8px' }}
                                    value={defaultValues.ownershipModel}
                                    onChange={(e) => setDefaultValues(prev => ({ ...prev, ownershipModel: e.target.value }))}
                                >
                                    <option value="Company Owned">Company Owned</option>
                                    <option value="Rental">Rental</option>
                                    <option value="Customer Owned">Customer Owned</option>
                                </select>
                            </div>
                            <div className="asset-default-item">
                                <span>Location:</span>
                                <input
                                    type="text"
                                    className="form-control"
                                    style={{ height: '28px', fontSize: '0.78rem', width: '140px', padding: '0 8px' }}
                                    value={defaultValues.location}
                                    onChange={(e) => setDefaultValues(prev => ({ ...prev, location: e.target.value }))}
                                    placeholder="Default Location"
                                />
                            </div>
                            <div className="asset-default-item">
                                <span>Status:</span>
                                <select
                                    className="form-control"
                                    style={{ height: '28px', fontSize: '0.78rem', width: 'auto', padding: '0 8px' }}
                                    value={defaultValues.status}
                                    onChange={(e) => setDefaultValues(prev => ({ ...prev, status: e.target.value }))}
                                >
                                    <option value="In_Stock">In Stock</option>
                                    <option value="Allocated">Allocated</option>
                                    <option value="In_Maintenance">In Maintenance</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Step 2 Footer Actions */}
                    <div className="asset-view-footer-bar">
                        <button
                            type="button"
                            className="ealm-btn ealm-btn-outline"
                            onClick={() => setCurrentStep(1)}
                        >
                            <FiArrowLeft /> Back to Step 1
                        </button>
                        <button
                            type="button"
                            className="ealm-btn ealm-btn-primary"
                            disabled={unmappedMandatory.length > 0 || isValidating}
                            onClick={() => runValidation()}
                        >
                            {isValidating ? (
                                <>
                                    <span className="spinner-border spinner-border-sm me-2" role="status" />
                                    Validating Records...
                                </>
                            ) : (
                                <>
                                    Next: Validate Records <FiArrowRight />
                                </>
                            )}
                        </button>
                    </div>
                </div>
            )}

            {/* =========================================================================
                STEP 3: VALIDATE RECORDS
               ========================================================================= */}
            {currentStep === 3 && validationResult && (
                <div className="asset-import-view-container">
                    {/* Interactive Category & Sub-Category Value Mapping Card */}
                    {unmatchedCategoryPairs.length > 0 && categoryTree.length > 0 && (
                        <div style={{
                            background: '#ffffff',
                            border: '1px solid #f59e0b',
                            borderRadius: '8px',
                            padding: '14px 16px',
                            marginBottom: '12px'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                                <div>
                                    <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <FiAlertTriangle style={{ color: '#d97706' }} />
                                        Fix Unrecognized Categories & Sub-Categories ({unmatchedCategoryPairs.length})
                                    </div>
                                    <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
                                        Map spreadsheet values to your portal&apos;s Categories and Sub-Categories without editing the Excel file.
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    className="ealm-btn ealm-btn-primary"
                                    style={{ height: '32px', fontSize: '0.8rem', borderRadius: '8px' }}
                                    disabled={isValidating || !Object.values(valueResolutionMap).some(v => v?.targetCategory)}
                                    onClick={applyCategoryValueMappings}
                                >
                                    {isValidating ? 'Applying...' : 'Apply Mapping & Re-validate'}
                                </button>
                            </div>

                            <div className="asset-table-wrapper" style={{ maxHeight: '220px', overflowY: 'auto' }}>
                                <table className="asset-mapping-table" style={{ marginBottom: 0 }}>
                                    <thead>
                                        <tr>
                                            <th style={{ width: '32%' }}>Spreadsheet Value</th>
                                            <th style={{ width: '24%' }}>Detected Issue</th>
                                            <th style={{ width: '22%' }}>Portal Category</th>
                                            <th style={{ width: '22%' }}>Portal Sub-Category</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {unmatchedCategoryPairs.map(pair => {
                                            const currentRes = valueResolutionMap[pair.key] || { targetCategory: '', targetSubCategory: '' };
                                            const selectedParent = categoryTree.find(c => c.name === currentRes.targetCategory);
                                            const childSubs = selectedParent?.subCategories || [];

                                            return (
                                                <tr key={pair.key}>
                                                    <td>
                                                        <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#0f172a' }}>
                                                            {pair.rawCat}
                                                            {pair.rawSub ? <span style={{ color: '#64748b', fontWeight: 500 }}> &rarr; {pair.rawSub}</span> : null}
                                                        </div>
                                                        <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                                                            {pair.count} {pair.count === 1 ? 'row' : 'rows'}
                                                        </div>
                                                    </td>
                                                    <td style={{ fontSize: '0.76rem', color: '#b45309' }}>
                                                        {pair.reason}
                                                    </td>
                                                    <td>
                                                        <select
                                                            className="form-control"
                                                            style={{ height: '32px', fontSize: '0.8rem', borderRadius: '8px' }}
                                                            value={currentRes.targetCategory}
                                                            onChange={(e) => {
                                                                const nextCat = e.target.value;
                                                                setValueResolutionMap(prev => ({
                                                                    ...prev,
                                                                    [pair.key]: {
                                                                        targetCategory: nextCat,
                                                                        targetSubCategory: ''
                                                                    }
                                                                }));
                                                            }}
                                                        >
                                                            <option value="">-- Keep As-Is --</option>
                                                            {categoryTree.map(cat => (
                                                                <option key={cat.id || cat.name} value={cat.name}>{cat.name}</option>
                                                            ))}
                                                        </select>
                                                    </td>
                                                    <td>
                                                        <select
                                                            className="form-control"
                                                            style={{ height: '32px', fontSize: '0.8rem', borderRadius: '8px' }}
                                                            value={currentRes.targetSubCategory}
                                                            disabled={!currentRes.targetCategory}
                                                            onChange={(e) => {
                                                                const nextSub = e.target.value;
                                                                setValueResolutionMap(prev => ({
                                                                    ...prev,
                                                                    [pair.key]: {
                                                                        ...prev[pair.key],
                                                                        targetSubCategory: nextSub
                                                                    }
                                                                }));
                                                            }}
                                                        >
                                                            <option value="">-- None --</option>
                                                            {childSubs.map(sub => (
                                                                <option key={sub.id || sub.name} value={sub.name}>{sub.name}</option>
                                                            ))}
                                                        </select>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* Filter Toolbar (All, Valid, Warnings, Errors) */}
                    <div className="asset-val-toolbar">
                        <div className="asset-filter-tabs">
                            <button type="button" className={`asset-filter-tab-btn ${valFilter === 'ALL' ? 'active' : ''}`} onClick={() => setValFilter('ALL')}>
                                All ({validationResult.totalRows})
                            </button>
                            <button type="button" className={`asset-filter-tab-btn ${valFilter === 'VALID' ? 'active' : ''}`} onClick={() => setValFilter('VALID')}>
                                Valid ({validationResult.validRows})
                            </button>
                            <button type="button" className={`asset-filter-tab-btn ${valFilter === 'WARNING' ? 'active' : ''}`} onClick={() => setValFilter('WARNING')}>
                                Warnings ({validationResult.warningRows})
                            </button>
                            <button type="button" className={`asset-filter-tab-btn ${valFilter === 'ERROR' ? 'active' : ''}`} onClick={() => setValFilter('ERROR')}>
                                Errors ({validationResult.errorRows})
                            </button>
                        </div>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <div style={{ position: 'relative', width: '260px' }}>
                                <FiSearch style={{ position: 'absolute', left: '10px', top: '8px', color: '#94a3b8' }} />
                                <input
                                    type="text"
                                    className="form-control"
                                    placeholder="Filter serial, model, or issues..."
                                    style={{ height: '30px', paddingLeft: '30px', fontSize: '0.78rem' }}
                                    value={valSearch}
                                    onChange={(e) => setValSearch(e.target.value)}
                                />
                            </div>
                            <button
                                type="button"
                                className="ealm-btn ealm-btn-outline"
                                style={{ height: '30px', fontSize: '0.76rem' }}
                                onClick={exportValidationReport}
                            >
                                <FiDownload /> Export CSV
                            </button>
                        </div>
                    </div>

                    {/* Validation Data Table */}
                    <div className="asset-table-wrapper">
                        <table className="asset-data-table">
                            <thead>
                                <tr>
                                    <th style={{ width: '6%', textAlign: 'center' }}>Row</th>
                                    <th style={{ width: '18%' }}>Serial Number</th>
                                    <th style={{ width: '20%' }}>Asset Model</th>
                                    <th style={{ width: '14%' }}>Category</th>
                                    <th style={{ width: '12%', textAlign: 'center' }}>Action</th>
                                    <th style={{ width: '10%', textAlign: 'center' }}>Status</th>
                                    <th style={{ width: '20%' }}>Validation Details</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredValRows.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                                            No records found matching current filter criteria.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredValRows.map((r) => {
                                        const data = r.mappedData || {};
                                        const isErr = r.status === 'ERROR';
                                        const isWarn = r.status === 'WARNING';
                                        const issues = [...(r.errors || []), ...(r.warnings || [])];

                                        return (
                                            <tr key={r.rowNumber}>
                                                <td style={{ textAlign: 'center', fontFamily: 'monospace', color: '#64748b' }}>#{r.rowNumber}</td>
                                                <td style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0f172a' }}>{data['Serial Number'] || '-'}</td>
                                                <td>{data['Asset Model Name'] || '-'}</td>
                                                <td>{data['Category'] || '-'}</td>
                                                <td style={{ textAlign: 'center' }}>
                                                    {r.willUpdate ? (
                                                        <span style={{ padding: '2px 8px', background: '#e0f2fe', color: '#0369a1', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 700 }}>
                                                            ~ Update
                                                        </span>
                                                    ) : isErr ? (
                                                        <span style={{ padding: '2px 8px', background: '#fef2f2', color: '#dc2626', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 700 }}>
                                                            ! Skip
                                                        </span>
                                                    ) : (
                                                        <span style={{ padding: '2px 8px', background: '#dcfce7', color: '#15803d', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 700 }}>
                                                            + Create
                                                        </span>
                                                    )}
                                                </td>
                                                <td style={{ textAlign: 'center' }}>
                                                    <span className={`asset-status-pill ${isErr ? 'error' : isWarn ? 'warning' : 'valid'}`}>
                                                        {isErr ? 'Error' : isWarn ? 'Warning' : 'Valid'}
                                                    </span>
                                                </td>
                                                <td>
                                                    {issues.length > 0 ? (
                                                        <div style={{ fontSize: '0.76rem', color: isErr ? '#dc2626' : '#d97706', lineHeight: 1.3 }}>
                                                            {issues.join('; ')}
                                                        </div>
                                                    ) : (
                                                        <span style={{ color: '#10b981', fontSize: '0.76rem' }}>Ready for import</span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Step 3 Footer Actions */}
                    <div className="asset-view-footer-bar">
                        <button
                            type="button"
                            className="ealm-btn ealm-btn-outline"
                            onClick={() => setCurrentStep(2)}
                        >
                            <FiArrowLeft /> Back to Step 2
                        </button>
                        <button
                            type="button"
                            className="ealm-btn ealm-btn-primary"
                            disabled={!validationResult.canProceed}
                            onClick={() => setCurrentStep(4)}
                        >
                            Next: Review & Confirm <FiArrowRight />
                        </button>
                    </div>
                </div>
            )}

            {/* =========================================================================
                STEP 4: REVIEW & CONFIRM
               ========================================================================= */}
            {currentStep === 4 && validationResult && (
                <div className="asset-import-view-container">
                    <div className="asset-review-grid">
                        {/* Left: Affected Records Preview Table */}
                        <div className="asset-review-column">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div className="asset-filter-tabs">
                                    <button
                                        type="button"
                                        className={`asset-filter-tab-btn ${reviewTab === 'CREATE' ? 'active' : ''}`}
                                        onClick={() => setReviewTab('CREATE')}
                                    >
                                        New Assets (+{validationResult.willCreateCount})
                                    </button>
                                    <button
                                        type="button"
                                        className={`asset-filter-tab-btn ${reviewTab === 'UPDATE' ? 'active' : ''}`}
                                        onClick={() => setReviewTab('UPDATE')}
                                    >
                                        Updates (~{validationResult.willUpdateCount})
                                    </button>
                                    {validationResult.errorRows > 0 && (
                                        <button
                                            type="button"
                                            className={`asset-filter-tab-btn ${reviewTab === 'SKIP' ? 'active' : ''}`}
                                            onClick={() => setReviewTab('SKIP')}
                                        >
                                            Skipped (!{validationResult.errorRows})
                                        </button>
                                    )}
                                </div>
                                <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                                    {validationResult.totalRows} total spreadsheet rows
                                </span>
                            </div>

                            <div className="asset-table-wrapper">
                                <table className="asset-data-table">
                                    <thead>
                                        <tr>
                                            <th style={{ width: '8%', textAlign: 'center' }}>Row</th>
                                            <th style={{ width: '24%' }}>Serial Number</th>
                                            <th style={{ width: '28%' }}>Model Name</th>
                                            <th style={{ width: '20%' }}>Category</th>
                                            <th style={{ width: '20%' }}>Location</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {validationResult.rowValidations
                                            .filter(r => {
                                                if (reviewTab === 'CREATE') return !r.willUpdate && r.status !== 'ERROR';
                                                if (reviewTab === 'UPDATE') return r.willUpdate;
                                                if (reviewTab === 'SKIP') return r.status === 'ERROR';
                                                return true;
                                            })
                                            .slice(0, 100)
                                            .map(r => {
                                                const d = r.mappedData || {};
                                                return (
                                                    <tr key={r.rowNumber}>
                                                        <td style={{ textAlign: 'center', fontFamily: 'monospace' }}>#{r.rowNumber}</td>
                                                        <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>{d['Serial Number'] || '-'}</td>
                                                        <td>{d['Asset Model Name'] || '-'}</td>
                                                        <td>{d['Category'] || '-'}</td>
                                                        <td>{d['Location'] || '-'}</td>
                                                    </tr>
                                                );
                                            })}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Right: Import Execution Options */}
                        <div className="asset-review-column">
                            <h4 style={{ margin: '0', fontSize: '0.88rem', color: '#0f172a', fontWeight: 700 }}>
                                Import Execution Safeguards
                            </h4>

                            <div className="asset-option-item">
                                <input
                                    type="checkbox"
                                    id="opt-autotag"
                                    checked={options.autoGenerateAssetTag}
                                    onChange={(e) => setOptions(prev => ({ ...prev, autoGenerateAssetTag: e.target.checked }))}
                                />
                                <div>
                                    <h5>Auto-generate Asset Tags</h5>
                                    <p>Generate sequential enterprise inventory tags (AST-XXXX) for new records.</p>
                                </div>
                            </div>

                            <div className="asset-option-item">
                                <input
                                    type="checkbox"
                                    id="opt-update"
                                    checked={options.updateExistingBySerial}
                                    onChange={(e) => setOptions(prev => ({ ...prev, updateExistingBySerial: e.target.checked }))}
                                />
                                <div>
                                    <h5>Update existing assets matching Serial Number</h5>
                                    <p>Update inventory records when a serial number already exists in database.</p>
                                    {options.updateExistingBySerial && (
                                        <div style={{ marginTop: '4px', fontSize: '0.72rem', color: '#d97706', fontWeight: 600 }}>
                                            ⚠ Warning: Matching assets will have their attributes updated.
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="asset-option-item">
                                <input
                                    type="checkbox"
                                    id="opt-skip"
                                    checked={options.skipInvalidRows}
                                    onChange={(e) => setOptions(prev => ({ ...prev, skipInvalidRows: e.target.checked }))}
                                />
                                <div>
                                    <h5>Skip invalid rows with errors</h5>
                                    <p>Proceed with importing valid assets while safely skipping problematic rows.</p>
                                </div>
                            </div>

                            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 14px' }}>
                                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>Pre-Flight Safeguards:</div>
                                <div style={{ fontSize: '0.76rem', color: '#64748b', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    <div><FiCheck style={{ color: '#10b981' }} /> Database transaction active (atomic commit)</div>
                                    <div><FiCheck style={{ color: '#10b981' }} /> Audit history entry logged in database</div>
                                    <div><FiCheck style={{ color: '#10b981' }} /> All Assets register refreshed immediately</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Step 4 Footer Actions */}
                    <div className="asset-view-footer-bar">
                        <button
                            type="button"
                            className="ealm-btn ealm-btn-outline"
                            onClick={() => setCurrentStep(3)}
                        >
                            <FiArrowLeft /> Back to Step 3
                        </button>
                        <button
                            type="button"
                            className="ealm-btn ealm-btn-primary"
                            disabled={isExecuting}
                            onClick={executeImport}
                            style={{ height: '36px', padding: '0 22px', fontWeight: 700 }}
                        >
                            {isExecuting ? (
                                <>
                                    <span className="spinner-border spinner-border-sm me-2" role="status" />
                                    Importing to Database...
                                </>
                            ) : (
                                <>
                                    Confirm & Execute Import <FiCheck />
                                </>
                            )}
                        </button>
                    </div>
                </div>
            )}

            {/* =========================================================================
                STEP 5: IMPORT RESULTS
               ========================================================================= */}
            {currentStep === 5 && executionResult && (
                <div className="asset-result-hero">
                    <div className={`asset-result-hero-icon ${executionResult.failedCount > 0 ? 'partial' : 'success'}`}>
                        {executionResult.failedCount > 0 ? <FiAlertTriangle /> : <FiCheck />}
                    </div>
                    <h2>{executionResult.failedCount > 0 ? 'Import Completed with Exceptions' : 'Import Batch Successfully Executed'}</h2>
                    <p>
                        Batch ID: <strong>{executionResult.batchId}</strong> &bull; {executionResult.summaryMessage}
                    </p>

                    {/* KPI Metrics */}
                    <div className="asset-result-kpi-grid">
                        <div className="asset-result-kpi-box created">
                            <h3>+{executionResult.createdCount}</h3>
                            <span>Created</span>
                        </div>
                        <div className="asset-result-kpi-box updated">
                            <h3>~{executionResult.updatedCount}</h3>
                            <span>Updated</span>
                        </div>
                        <div className="asset-result-kpi-box skipped">
                            <h3>!{executionResult.skippedCount}</h3>
                            <span>Skipped</span>
                        </div>
                        <div className="asset-result-kpi-box failed">
                            <h3>!{executionResult.failedCount}</h3>
                            <span>Failed</span>
                        </div>
                    </div>

                    {/* Error report button if any failures */}
                    {(executionResult.failedCount > 0 || executionResult.skippedCount > 0) && (
                        <div style={{ marginBottom: '20px' }}>
                            <button
                                type="button"
                                className="ealm-btn ealm-btn-outline"
                                style={{ height: '34px', color: '#dc2626', borderColor: '#fca5a5' }}
                                onClick={downloadErrorReport}
                            >
                                <FiDownload /> Download Error Report (.csv)
                            </button>
                        </div>
                    )}

                    {/* Action Buttons */}
                    <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                        <button
                            type="button"
                            className="ealm-btn ealm-btn-primary"
                            onClick={() => navigate('/assets')}
                        >
                            <FiExternalLink /> View in All Assets
                        </button>
                        <button
                            type="button"
                            className="ealm-btn ealm-btn-outline"
                            onClick={() => navigate('/assets/import-history')}
                        >
                            <FiClock /> View Import History
                        </button>
                        <button
                            type="button"
                            className="ealm-btn ealm-btn-outline"
                            onClick={resetWizard}
                        >
                            <FiRefreshCw /> Import Another Spreadsheet
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AssetImportModule;
