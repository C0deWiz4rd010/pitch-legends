import { expect,test } from '@playwright/test';
import { collectErrors } from './console';
import { storeKeys } from './storage';

test('quick play exposes independent audio controls without requiring a career', { tag: '@cross' },async({page})=>{
  const errors = collectErrors(page);
  await page.goto('/play');
  await expect(page.locator('.graphics-loading')).toHaveCount(0,{timeout:30_000});
  await page.getByRole('button',{name:'Match pausieren'}).click();
  await page.getByRole('tab',{name:'Ton'}).click();
  const panel=page.getByRole('region',{name:'Ton'});
  await expect(panel).toBeVisible();
  await panel.getByRole('slider',{name:'Effekte',exact:true}).fill('0');
  await expect(panel.getByRole('slider',{name:'Musik',exact:true})).toHaveValue('0.35');
  await panel.getByRole('slider',{name:'Publikum',exact:true}).fill('0.2');
  const music=panel.getByRole('slider',{name:'Musik',exact:true});
  await music.focus();await page.keyboard.press('ArrowRight');
  await expect(music).toHaveValue('0.4');
  await panel.getByRole('checkbox').uncheck();
  await expect(panel.getByRole('checkbox')).not.toBeChecked();
  expect((await storeKeys(page)).filter(key=>/pitch-legends:(save|match-checkpoint)/.test(key))).toEqual([]);
  expect(errors).toEqual([]);
});
