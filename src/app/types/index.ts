export type SignInFormData = {
  username: string;
  password: string;
};

export type SignUpFormData = {
  username: string;
  email?: string;
  password: string;
  confirmPassword: string;
};

export * from './chat';
