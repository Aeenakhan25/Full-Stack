import {
  ArgumentMetadata,
  Injectable,
  Logger,
  PipeTransform,
} from '@nestjs/common';

@Injectable()
export class TracedValidationPipe implements PipeTransform {
  private readonly logger = new Logger(TracedValidationPipe.name);

  transform(value: unknown, metadata: ArgumentMetadata): unknown {
    const traceEnabled = typeof process !== 'undefined' && process.env?.LIFECYCLE_TRACE === 'true';
    if (traceEnabled) {
      this.logger.log(`4. Pipe (TracedValidationPipe) validating ${metadata.type}`);
    }
    return value;
  }
}
