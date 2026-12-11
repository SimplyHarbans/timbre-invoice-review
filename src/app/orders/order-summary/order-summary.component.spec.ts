import { HttpClientTestingModule } from '@angular/common/http/testing';
import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { OrderService } from '../../shared/order.service';
import { OrderSummaryComponent } from './order-summary.component';

describe('OrderSummaryComponent', () => {
  let fixture: ComponentFixture<OrderSummaryComponent>;
  let saved: string;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [OrderSummaryComponent],
      imports: [HttpClientTestingModule]
    }).compileComponents();
  }));

  beforeEach(() => {
    saved = localStorage.getItem('orderSummary');
    localStorage.removeItem('orderSummary');
    fixture = TestBed.createComponent(OrderSummaryComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    if (saved === null) {
      localStorage.removeItem('orderSummary');
    } else {
      localStorage.setItem('orderSummary', saved);
    }
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('renders and caches the inclusive day count, order count and decimal charge', () => {
    const service: OrderService = TestBed.get(OrderService);
    service.add_order_summary(12.39, 2, new Date(2026, 2, 28), new Date(2026, 2, 30));
    fixture.detectChanges();

    const summary: HTMLElement = fixture.nativeElement.querySelector('table');
    expect(summary.textContent).toMatch(/No\. of Days\s*:\s*3/);
    expect(summary.textContent).toMatch(/No\. of Orders\s*:\s*2/);
    expect(summary.textContent).toMatch(/Total Charge\s*:\s*12\.39/);
    expect(JSON.parse(localStorage.getItem('orderSummary'))).toEqual(jasmine.objectContaining({
      dateDiff: 3, noOfOrders: 2, totalCharge: 12.39
    }));
  });
});
