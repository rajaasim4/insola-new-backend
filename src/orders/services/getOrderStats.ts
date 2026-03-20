import { Order } from '../models/Order.js';

export async function getOrderStats() {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  
  // Total orders count
  const totalOrders = await Order.countDocuments({ paymentStatus: 'success' });
  
  // This month's income
  const monthlyOrders = await Order.find({
    paymentStatus: 'success',
    createdAt: { $gte: startOfMonth },
  }).lean();
  
  const monthlyIncome = monthlyOrders.reduce((sum, order) => sum + order.totalAmount, 0);
  
  // New customers this month (unique emails)
  const monthlyEmails = await Order.distinct('email', {
    createdAt: { $gte: startOfMonth },
  });
  
  const newCustomers = monthlyEmails.length;
  
  return {
    totalOrders,
    monthlyIncome,
    newCustomers,
  };
}
