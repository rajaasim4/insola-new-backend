import { Order } from '../models/Order.js';
import type { CreateOrderInput } from '../validation/createOrderSchema.js';

export async function createOrder(data: CreateOrderInput) {
  const order = new Order(data);
  await order.save();
  return order;
}
