export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

// The logout operation has no request body; it authenticates with a bearer token.
export interface LogoutResponse {
  message: string;
}
