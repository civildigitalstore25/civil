import bcrypt from 'bcryptjs';
import { model, type Document } from '../db/odm.js';

export type UserRole = 'user' | 'admin' | 'superadmin';
export type AuthProvider = 'local' | 'google';

export interface IUser extends Document {
  name: string;
  email: string;
  phone: string;
  password?: string;
  authProvider: AuthProvider;
  googleId?: string;
  passwordResetTokenHash?: string;
  passwordResetExpiresAt?: Date;
  passwordChangedAt?: Date;
  tokenVersion: number;
  role: UserRole;
  permissions: string[];
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

export const User = model<IUser>({
  name: 'User',
  table: 'users',
  timestamps: true,
  fields: {
    name: { type: 'string', required: true, trim: true },
    email: { type: 'string', required: true, unique: true, lowercase: true, trim: true },
    phone: { type: 'string', trim: true, default: '', index: true },
    password: { type: 'string', minlength: 8, select: false },
    authProvider: { type: 'string', enum: ['local', 'google'], default: 'local' },
    // Unique like Mongoose's sparse index: MySQL unique keys allow many NULLs.
    googleId: { type: 'string', unique: true, select: false },
    passwordResetTokenHash: { type: 'string', select: false, index: true },
    passwordResetExpiresAt: { type: 'date', select: false },
    passwordChangedAt: { type: 'date' },
    tokenVersion: { type: 'number', default: 0, min: 0 },
    role: { type: 'string', enum: ['user', 'admin', 'superadmin'], default: 'user' },
    permissions: {
      type: 'array',
      of: 'string',
      default: () => ['dashboard', 'products', 'draft-products', 'banners', 'categories', 'orders', 'carts', 'reviews', 'users', 'admins', 'profile'],
    },
  },
  // Hash password before saving (same as the Mongoose pre('save') hook).
  preSave: async (user: IUser) => {
    if (!user.isModified('password') || !user.password) return;
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(user.password, salt);
  },
  methods: {
    async comparePassword(this: IUser, candidatePassword: string): Promise<boolean> {
      if (!this.password) return false;
      return bcrypt.compare(candidatePassword, this.password);
    },
  },
});

export default User;
