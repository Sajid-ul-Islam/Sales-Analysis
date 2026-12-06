declare module 'parquetjs-lite' {
  export interface ParquetFieldDefinition {
    type: string;
    optional?: boolean;
    encoding?: string;
    compression?: string;
    repeated?: boolean;
  }

  export class ParquetSchema {
    constructor(schema: Record<string, ParquetFieldDefinition>);
  }

  export class ParquetWriter {
    static openFile(
      schema: ParquetSchema,
      path: string,
      opts?: { compression?: string; rowGroupSize?: number }
    ): Promise<ParquetWriter>;
    appendRow(row: object): Promise<void>;
    close(): Promise<void>;
  }

  const parquet: {
    ParquetSchema: typeof ParquetSchema;
    ParquetWriter: typeof ParquetWriter;
  };
  export default parquet;
}
