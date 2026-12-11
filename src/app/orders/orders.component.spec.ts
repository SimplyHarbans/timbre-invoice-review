import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { NgbModule } from '@ng-bootstrap/ng-bootstrap';
import { JwPaginationComponent } from 'jw-angular-pagination';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';

import { OrderEnquiryComponent } from './order-enquiry/order-enquiry.component';
import { OrderResultComponent } from './order-result/order-result.component';
import { OrderSummaryComponent } from './order-summary/order-summary.component';
import { OrdersComponent } from './orders.component';

describe('OrdersComponent', () => {
  let fixture: ComponentFixture<OrdersComponent>;
  let view: HTMLElement;
  let http: HttpTestingController;
  const keys = ['Orders', 'orderSummary'];
  let saved: string[];

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [
        OrdersComponent, OrderEnquiryComponent, OrderResultComponent,
        OrderSummaryComponent, JwPaginationComponent
      ],
      imports: [
        FormsModule, HttpClientTestingModule, NgbModule,
        BsDatepickerModule.forRoot(), NoopAnimationsModule
      ]
    }).compileComponents();
  }));

  beforeEach(() => {
    saved = keys.map(key => localStorage.getItem(key));
    keys.forEach(key => localStorage.removeItem(key));
    http = TestBed.get(HttpTestingController);
    fixture = TestBed.createComponent(OrdersComponent);
    view = fixture.nativeElement;
    fixture.detectChanges();
    const customers = http.expectOne('http://localhost:3000/customers');
    expect(customers.request.method).toBe('GET');
    customers.flush([{ id: '1', name: 'Studio One' }]);
    fixture.detectChanges();
  });

  afterEach(() => {
    keys.forEach((key, i) => {
      if (saved[i] === null) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, saved[i]);
      }
    });
    http.verify();
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
    expect(view.querySelector('#customer').textContent).toContain('Studio One');
  });

  it('filters by customer and inclusive dates, renders charges, then resets the invoice', async(async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    const customer = view.querySelector<HTMLSelectElement>('#customer');
    customer.value = '1';
    customer.dispatchEvent(new Event('change'));
    const enquiry = fixture.debugElement.query(By.directive(OrderEnquiryComponent)).componentInstance;
    enquiry.startDate = enquiry.endDate = new Date(2026, 2, 29);
    fixture.detectChanges();

    const order = (id: string, day: number, name: string) => ({
      id,
      created_at: new Date(2026, 2, day, 23, 59).toISOString(),
      recipient: { name, email: 'fixture@example.invalid' },
      delivery: { courier: 'Local', method: 'Standard' },
      charge_customer: { currency: 'EUR', total_price: '12.39' },
      items: [{ id: 'item-1', name: 'Cable', quantity: 1,
        total_price: { currency: 'EUR', amount: '8.42' } }]
    });

    view.querySelector('form').dispatchEvent(new Event('submit'));
    const orders = http.expectOne('http://localhost:3000/orders');
    expect(orders.request.method).toBe('GET');
    orders.flush([order('1', 29, 'Included'), order('1', 30, 'Later'), order('2', 29, 'Other')]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const summary = view.querySelector('app-order-summary');
    const results = view.querySelector('app-order-result');
    expect(summary.textContent).toMatch(/No\. of Days\s*:\s*1/);
    expect(summary.textContent).toMatch(/No\. of Orders\s*:\s*1/);
    expect(summary.textContent).toMatch(/Total Charge\s*:\s*12\.39/);
    expect(results.querySelectorAll('tbody').length).toBe(1);
    expect(results.textContent).toContain('Included');
    expect(results.textContent).toContain('EUR 8.42');

    view.querySelector<HTMLButtonElement>('form button[type="button"]').click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(summary.textContent).toMatch(/Total Charge\s*:\s*0\.00/);
    expect(results.querySelectorAll('tbody').length).toBe(0);
    expect(JSON.parse(localStorage.getItem('Orders'))).toEqual([]);
    expect(customer.value).toBe('');
  }));
});
