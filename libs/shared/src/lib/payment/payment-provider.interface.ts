export interface IPaymentProvider {
  processPayment(
    orderId: string,
    amount: number,
    currency: string,
  ): Promise<{ paymentId: string }>;
}
