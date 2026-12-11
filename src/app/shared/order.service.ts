import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { currencyAmount, calendarDays } from './invoice';
import { Subject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  
  ordersReceived = new Subject<any[]>();
  ordersSummaryReceived = new Subject<any[]>();

  orders : any[] = [];
  orderSummary : any = {};
  collectionSize : number = 0;

  baseUrl:string = "http://localhost:3000";

  constructor(private httpClient : HttpClient) {
  }

  add_order(order: any) {
    this.orders.push(this.processOrderData(order))
    this.ordersReceived.next(this.orders);
  }

  add_order_summary(totalCharge: number, noOfOrders: number, startDate: Date, endDate: Date){
    this.collectionSize = noOfOrders;
    this.orderSummary = this.getOrderSummary(totalCharge, noOfOrders, this.orderSummary, startDate, endDate);
    this.ordersSummaryReceived.next(this.orderSummary);
  }

  get_orders(url: string){
    return this.httpClient.get(this.baseUrl + url);
  }

  get_order_summary() {
    return this.orderSummary;
  }

  get_collection_size() {
    return this.collectionSize;
  }

  clear_orders(){
    return this.orders=[];
  }

  get_orders_byId(url: string){
    return this.httpClient.get(this.baseUrl + url);
  }

  processOrderData(data: any) {
    const amounts = data.items.map(item => item.total_price);
    const total = currencyAmount(amounts.map(p => ({currency: p.currency, total_price: p.amount})));
    return { ...data, items_total: total, base_currency: amounts.length ? amounts[0].currency : '' };
  }

  getOrderSummary(totalCharge: number, noOfOrder: number, orderSummary:any, date1, date2) {
    orderSummary.startDate = date1;
    orderSummary.endDate = date2;
    orderSummary.dateDiff = '';
    orderSummary.noOfOrders = noOfOrder;
    orderSummary.totalCharge = totalCharge;
    if(date1 && date2) {
      orderSummary.dateDiff = this.countDays(date1,date2);
    }
    return orderSummary;
  }

  countDays(date1: Date, date2: Date) {
    return calendarDays(date1, date2);
  }
}
