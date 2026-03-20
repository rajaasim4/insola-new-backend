export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(args: { statusCode: number; code: string; message: string }) {
    super(args.message);
    this.statusCode = args.statusCode;
    this.code = args.code;
  }
}
