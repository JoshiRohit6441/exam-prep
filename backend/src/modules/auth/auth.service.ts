import bcrypt from 'bcryptjs';
import { User } from '../../models/User';
import { ConflictError, UnauthorizedError } from '../../utils/AppError';
import { generateToken } from '../../middleware/auth';
import { sanitizeString } from '../../utils/sanitize';

const SALT_ROUNDS = 12;

export const registerUser = async (name: string, email: string, password: string) => {
  const sanitizedName = sanitizeString(name);
  const existing = await User.findOne({ email });
  if (existing) {
    throw new ConflictError('Email already registered');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await User.create({ name: sanitizedName, email, passwordHash });
  const token = generateToken(user._id.toString());

  return { user, token };
};

export const loginUser = async (email: string, password: string) => {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const token = generateToken(user._id.toString());
  return { user, token };
};
