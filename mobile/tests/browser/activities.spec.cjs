const { test, expect } = require('./google-fixture.cjs');
test('a manual run persists across reload and opens its details and Story', async ({
  page,
  backend,
}) => {
  void backend;
  test.setTimeout(300000);
  await page.goto('/workspace');
  await page.getByRole('button', { name: 'Activities', exact: true }).click();
  await expect(page.getByText('0 activities', { exact: true })).toBeVisible();
  await page
    .getByRole('button', { name: 'Start activity', exact: true })
    .click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Log manually' }).click();
  await page.getByLabel('Distance (km)', { exact: true }).fill('2.40');
  await page.getByLabel('Moving time', { exact: true }).fill('15:00');
  await page.getByRole('button', { name: 'Save activity' }).click();
  await expect(page.getByText('6:15/km', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'View details' }).click();
  await expect(page.getByText('No recorded splits')).toBeVisible();
  await page.getByRole('button', { name: 'Share Story' }).click();
  await expect(
    page.getByRole('button', { name: 'Map', exact: true }),
  ).toBeDisabled();
});

test('GPS run can pause, resume and recover its draft after a reload', async ({
  page,
  context,
  backend,
}) => {
  void backend;
  test.setTimeout(180000);
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({
    latitude: 31.5,
    longitude: 74.3,
    accuracy: 5,
  });
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.abort(),
  );
  await page.goto('/activities');
  await page
    .getByRole('button', { name: 'Start activity', exact: true })
    .click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Start run', exact: true }).click();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await page.getByRole('button', { name: /Finish/ }).click();
  await page.getByRole('button', { name: 'Keep recording' }).click();
  await page.reload();
  await expect(
    page.getByText('Recover your run', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByText('Run saved', { exact: true })).toBeVisible();
});
