import { browser, by, element, logging, ExpectedConditions } from 'protractor';

describe('Invoice application', () => {
  it('opens the invoice enquiry, totals the fixture orders and resets', async () => {
    await browser.get('/');
    expect(await element(by.css('app-order-enquiry h2')).getText()).toBe('Invoice enquiry');

    await element(by.buttonText('Search orders')).click();
    const summary = element(by.css('app-order-summary table'));
    await browser.wait(ExpectedConditions.textToBePresentInElement(summary, '128.14'), 5000);
    expect(await summary.getText()).toMatch(/No\. of Orders\s*:\s*14/);
    expect(await element.all(by.css('app-order-result tbody')).count()).toBe(10);

    const toggle = element.all(by.buttonText('Show items')).first();
    await toggle.click();
    expect(await element(by.buttonText('Hide items')).getAttribute('aria-expanded')).toBe('true');

    await element(by.buttonText('Reset')).click();
    expect(await summary.getText()).toMatch(/Total Charge\s*:\s*0\.00/);
    expect(await element.all(by.css('app-order-result tbody')).count()).toBe(0);
  });

  afterEach(async () => {
    const logs = await browser.manage().logs().get(logging.Type.BROWSER);
    expect(logs).not.toContain(jasmine.objectContaining({
      level: logging.Level.SEVERE,
    } as logging.Entry));
  });
});
