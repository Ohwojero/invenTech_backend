import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { EnvValidation } from './env.validation';

export function validate(config: Record<string, unknown>) {
  const validated = plainToInstance(EnvValidation, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    throw new Error(errors.toString());
  }
  return validated;
}
