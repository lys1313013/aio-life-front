export interface DoubanImportPreview {
  total: number;
  newCount: number;
  duplicateCount: number;
  errorCount: number;
  duplicates: Array<{
    doubanSubjectId: string;
    existingId: string;
    existingTitle: string;
    rowNumber: number;
    title: string;
  }>;
  errors: Array<{ message: string; rowNumber: number }>;
}

export interface DoubanImportResult {
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
}
