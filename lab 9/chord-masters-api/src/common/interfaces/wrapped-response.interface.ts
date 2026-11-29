export interface WrappedResponse<T> {
  success: true;
  data: T;
  requestId: string;
  timestamp: string;
}
