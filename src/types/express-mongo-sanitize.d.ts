declare module 'express-mongo-sanitize' {
  import { RequestHandler } from 'express';

  interface MongoSanitizeOptions {
    replaceWith?: string;
    allowDots?: boolean;
    dryRun?: boolean;
    onSanitize?: (params: { req: unknown; key: string }) => void;
  }

  function mongoSanitize(options?: MongoSanitizeOptions): RequestHandler;
  namespace mongoSanitize {
    function sanitize<T>(target: T, options?: Pick<MongoSanitizeOptions, 'replaceWith' | 'allowDots'>): T;
    function has(target: unknown, allowDots?: boolean): boolean;
  }

  export = mongoSanitize;
}
