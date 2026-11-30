import { m } from '#/paraglide/messages'
import { AccountPicture } from './pictures/AccountPicture'
import { CataloguePicture } from './pictures/CataloguePicture'
import { FurniturePicture } from './pictures/FurniturePicture'
import { PlanPicture } from './pictures/PlanPicture'
import { ProductPicture } from './pictures/ProductPicture'
import { StylePicture } from './pictures/StylePicture'

/** The way through the product, in the order a person takes it: a title, one line, a picture. */
export const HOME_STEPS = [
  {
    title: m.home_step_style_title,
    line: m.home_step_style_line,
    Picture: StylePicture,
  },
  {
    title: m.home_step_account_title,
    line: m.home_step_account_line,
    Picture: AccountPicture,
  },
  {
    title: m.home_step_plan_title,
    line: m.home_step_plan_line,
    Picture: PlanPicture,
  },
  {
    title: m.home_step_furniture_title,
    line: m.home_step_furniture_line,
    Picture: FurniturePicture,
  },
  {
    title: m.home_step_product_title,
    line: m.home_step_product_line,
    Picture: ProductPicture,
  },
  {
    title: m.home_step_catalogue_title,
    line: m.home_step_catalogue_line,
    Picture: CataloguePicture,
  },
] as const
