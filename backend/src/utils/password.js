import bcrypt from 'bcrypt';
import { authConfig } from '../config/env.js';

export const hashPassword = plain =>
  bcrypt.hash(String(plain), authConfig.bcryptSaltRounds);

export const comparePassword = (plain, hash) => bcrypt.compare(String(plain), hash);

