import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { CustomerService } from '../../shared/customer.service';
import { OrderService } from '../../shared/order.service';
import { Customer } from '../../shared/customer.model';
import { currencyAmount, selectOrders } from '../../shared/invoice';

@Component({
  selector: 'app-order-enquiry',
  templateUrl: './order-enquiry.component.html',
  styleUrls: ['./order-enquiry.component.css']
})
export class OrderEnquiryComponent implements OnInit, OnDestroy {
  startDate: Date = null;
  endDate: Date = null;
  custSelect = '';
  customers: Customer[] = [];
  error = '';
  loading = false;
  private pending: Subscription;
  private customersRequest: Subscription;

  constructor(private customerService: CustomerService, private orderService: OrderService) {}

  ngOnInit() {
    this.customersRequest = this.customerService.get_customers().subscribe(
      (rows: Customer[]) => this.customers = rows,
      () => this.error = 'Customer list unavailable. Check the local mock server.'
    );
  }

  ngOnDestroy() {
    if (this.pending) { this.pending.unsubscribe(); }
    if (this.customersRequest) { this.customersRequest.unsubscribe(); }
  }

  onSearch() {
    if (this.pending) { this.pending.unsubscribe(); }
    const customer = this.custSelect;
    const start = this.startDate;
    const end = this.endDate;
    this.error = '';
    this.loading = true;
    this.pending = this.orderService.get_orders('/orders').subscribe((rows: any[]) => {
      this.loading = false;
      try {
        const picked = selectOrders(rows, customer, start, end);
        const total = currencyAmount(picked.map(row => row.charge_customer));
        const items = picked.map(row => this.orderService.processOrderData(row));
        this.orderService.add_order_summary(total, items.length, start, end);
        this.orderService.orders = items;
        this.orderService.ordersReceived.next(items);
      } catch (error) {
        this.error = 'Could not update the previous results. ' + error.message;
      }
    }, () => {
      this.loading = false;
      this.error = 'Could not update the results. Check the mock server and retry.';
    });
  }

  onReset() {
    if (this.pending) { this.pending.unsubscribe(); }
    this.startDate = this.endDate = null;
    this.custSelect = this.error = '';
    this.loading = false;
    this.orderService.clear_orders();
    this.orderService.ordersReceived.next([]);
    this.orderService.add_order_summary(0, 0, null, null);
  }
}
