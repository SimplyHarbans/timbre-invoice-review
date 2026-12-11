import { HttpClientTestingModule } from '@angular/common/http/testing';
import { async, ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { NgbModule } from '@ng-bootstrap/ng-bootstrap';
import { JwPaginationComponent } from 'jw-angular-pagination';

import { OrderService } from '../../shared/order.service';
import { OrderResultComponent } from './order-result.component';

describe('OrderResultComponent', () => {
  let fixture: ComponentFixture<OrderResultComponent>;
  let saved: string;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [OrderResultComponent, JwPaginationComponent],
      imports: [HttpClientTestingModule, NgbModule]
    }).compileComponents();
  }));

  beforeEach(() => {
    saved = localStorage.getItem('Orders');
    localStorage.removeItem('Orders');
    fixture = TestBed.createComponent(OrderResultComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    if (saved === null) {
      localStorage.removeItem('Orders');
    } else {
      localStorage.setItem('Orders', saved);
    }
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('renders an order from the service and toggles the item details', fakeAsync(() => {
    const service: OrderService = TestBed.get(OrderService);
    service.add_order({
      id: '1',
      created_at: new Date(2026, 2, 29).toISOString(),
      recipient: { name: 'Studio One', email: 'fixture@example.invalid' },
      delivery: { courier: 'Local', method: 'Standard' },
      items: [{ id: 'item-1', name: 'Cable', quantity: 1,
        total_price: { currency: 'EUR', amount: '8.42' } }]
    });
    fixture.detectChanges();

    tick();
    fixture.detectChanges();

    const table: HTMLTableElement = fixture.nativeElement.querySelector('table');
    const toggle = table.querySelector('button');
    const details = table.querySelector('tbody tr:nth-child(2)');
    expect(table.textContent).toContain('Studio One');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(details.classList.contains('show')).toBe(false);

    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(details.classList.contains('show')).toBe(true);
    expect(details.textContent).toContain('Cable');

    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(details.classList.contains('show')).toBe(false);
  }));
});
