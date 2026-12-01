import { CONTACT_EMAIL, ICO, OPERATOR } from '../placeholders'
import type { LegalDocument } from '../legalDocument'

// The terms of use (B9, 2026-12-01). Changes go into `terms.cs.ts` in the same commit.
export const termsEn: LegalDocument = {
  title: 'Terms of use',
  updated: {
    label: 'Last updated:',
    date: '1 December 2026',
    iso: '2026-12-01',
  },
  intro: [
    'These terms are the agreement between you and us when you use moveinly. Please read them before you create an account. If you do not agree, do not use moveinly.',
  ],
  sections: [
    {
      id: 'operator',
      heading: 'Who runs moveinly',
      blocks: [
        `moveinly is run by ${OPERATOR}, IČO ${ICO} (“we”). You can reach us at ${CONTACT_EMAIL}.`,
      ],
    },
    {
      id: 'service',
      heading: 'What moveinly is',
      blocks: [
        'moveinly is a web app for planning how a new home will be furnished: you draw a floor plan, place furniture with its real sizes, add real products from shops, keep a shopping list and a budget, and find products in our catalogue that fit a place and suit your taste.',
        'moveinly is free to use. If we ever introduce paid features, we will tell you in advance, and nothing will be charged without your explicit order.',
        'We keep improving moveinly, so features may change, be added or be removed. We try to keep it available, but cannot promise that it always is or that it is free of errors.',
      ],
    },
    {
      id: 'account',
      heading: 'Your account',
      blocks: [
        [
          'You can take the ',
          { text: 'style quiz', to: '/style' },
          ' without an account. To keep projects you need one: with an e-mail address and a password, or with Google.',
        ],
        {
          list: [
            'Give a real e-mail address that is yours: we send the codes for confirming it and for resetting your password there.',
            'Keep your password to yourself. You are responsible for what is done with your account, unless someone used it without any fault of yours.',
            'An account is for one person. You must be at least 15 years old.',
          ],
        },
        [
          'You can delete your account at any time on the ',
          { text: 'account page', to: '/account' },
          '. How deleting works, and why it waits while a project has changes your account does not have yet, is explained in the ',
          { text: 'privacy policy', to: '/privacy' },
          '.',
        ],
      ],
    },
    {
      id: 'content',
      heading: 'Your projects and images',
      blocks: [
        'What you put into moveinly (plans, notes, products, plan images) stays yours. You allow us to store it, copy it between your devices and process it as far as needed to run moveinly for you; nothing more.',
        'Upload only images you may use, and nothing unlawful. We may remove content that breaks the law or these terms.',
        'Keep your own copy of what matters to you: “Download all my projects” on the account page and the export of each project are there for that.',
      ],
    },
    {
      id: 'sizes',
      heading: 'Sizes, fit checks and pictures',
      blocks: [
        'moveinly shows sizes, distances, warnings (for example that a piece blocks a door) and whether a product fits a place. These are calculated from what you entered and from what shops state about their products. They help you plan; they do not replace measuring.',
        'Measure your rooms and check a product’s sizes with the shop before you buy. The 3D view and the pictures are illustrations, not exact renders of real products. We are not responsible for a purchase made only on the basis of a calculation or picture in moveinly.',
      ],
    },
    {
      id: 'shops',
      heading: 'Products, shops and partner links',
      blocks: [
        'We do not sell anything. When you buy a product, you buy it from the shop, under the shop’s terms; the shop is responsible for the product, its price, delivery, returns and warranty.',
        'Prices, old prices (“the shop’s price before the sale”), stock, photos, descriptions and sizes in the catalogue come from the shops’ product feeds and pages. They may be out of date or wrong: what the shop says on its own website when you order is what counts.',
        'Some links to shops are partner links, marked “Partner link”. They lead through the affiliate network eHUB to the shop. If you buy through such a link, the shop pays us a commission. It costs you nothing extra: the price is the same as without the link.',
        'The catalogue lists products of shops we have a partner program with.',
        'How the catalogue is ordered: by the sort you choose. If you have a taste profile, it opens sorted “By taste”: first the products whose colours and materials match your profile, then the cheaper ones. Without a profile, the catalogue page opens with the cheapest first, and the panel by an item on your plan with the products that fill the place most closely. The other sorts go by price or by how closely a product fills the place. In the panel by an item, products are first grouped by how they fit the place (fits, snug, size not stated, does not fit), and the chosen sort applies within each group. Commissions do not affect the order, and no shop pays to be shown higher.',
        'A product you add by its link: our server reads the shop’s page once, to fill in the name, price and sizes for you. Check them: a page can be read wrongly.',
      ],
    },
    {
      id: 'use',
      heading: 'Using moveinly fairly',
      blocks: [
        'Please do not:',
        {
          list: [
            'try to get into other people’s accounts or data, or into parts of moveinly not meant for you;',
            'download the catalogue or other data automatically, or use moveinly to read other websites in bulk;',
            'get around limits, the protection of the sign-in forms or other security measures;',
            'disrupt moveinly or overload it on purpose.',
          ],
        },
        'If an account breaks these terms seriously, or repeatedly after a warning, we may suspend or close it. Unless the law or the safety of others prevents it, we tell you why and give you the chance to download your projects first.',
      ],
    },
    {
      id: 'liability',
      heading: 'Liability',
      blocks: [
        'We provide moveinly free of charge, as it is. As far as the law allows, we are not liable for indirect damage, such as a lost profit or a purchase that did not work out. Nothing in these terms limits liability that the law does not allow to be limited, such as for damage caused intentionally or by gross negligence, or the rights you have as a consumer.',
      ],
    },
    {
      id: 'changes',
      heading: 'Changes to these terms',
      blocks: [
        'We may change these terms when moveinly or the law changes. The date at the top says when they last changed. We tell you about an important change in the app or by e-mail at least 14 days before it takes effect. If you do not agree, you can delete your account before then; using moveinly after the change means you accept it.',
      ],
    },
    {
      id: 'law',
      heading: 'Law and disputes',
      blocks: [
        'These terms are governed by Czech law. If you are a consumer living in another EU country, you keep the protection that the mandatory law of your country gives you.',
        `If something goes wrong, write to us first at ${CONTACT_EMAIL}: we want to solve it. As a consumer you can also turn to the Czech Trade Inspection Authority (Česká obchodní inspekce, www.coi.cz), which handles out-of-court consumer disputes, or to a court.`,
      ],
    },
  ],
}
