import { m } from '#/paraglide/messages'
import { CATALOGUE_DEMO_MS } from './demo/catalogueDemo'
import { PRODUCT_DEMO_MS } from './demo/productDemo'
import { AccountPicture } from './pictures/AccountPicture'
import { CataloguePicture } from './pictures/CataloguePicture'
import { FurniturePicture } from './pictures/FurniturePicture'
import { PlanPicture } from './pictures/PlanPicture'
import { ProductPicture } from './pictures/ProductPicture'
import { StylePicture } from './pictures/StylePicture'
import { SOFA_DEMO_MS } from './play/sofaDemo'

/**
 * The way through the product, in the order a person takes it: a title, one line, a picture, and how
 * long the picture's own demo plays (ms, 0 for a still one). */
export const HOME_STEPS = [
  {
    title: m.home_step_style_title,
    line: m.home_step_style_line,
    Picture: StylePicture,
    demoMs: 0,
  },
  {
    title: m.home_step_account_title,
    line: m.home_step_account_line,
    Picture: AccountPicture,
    demoMs: 0,
  },
  {
    title: m.home_step_plan_title,
    line: m.home_step_plan_line,
    Picture: PlanPicture,
    demoMs: 0,
  },
  {
    title: m.home_step_furniture_title,
    line: m.home_step_furniture_line,
    Picture: FurniturePicture,
    demoMs: SOFA_DEMO_MS,
  },
  {
    title: m.home_step_product_title,
    line: m.home_step_product_line,
    Picture: ProductPicture,
    demoMs: PRODUCT_DEMO_MS,
  },
  {
    title: m.home_step_catalogue_title,
    line: m.home_step_catalogue_line,
    Picture: CataloguePicture,
    demoMs: CATALOGUE_DEMO_MS,
  },
] as const
