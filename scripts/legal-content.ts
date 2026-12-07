/**
 * Initial legal/disclosure drafts. These are explanatory DRAFTS only: they do not reproduce
 * statutory text, which must be inserted from official sources and reviewed by the supervising
 * Michigan broker and qualified Michigan real estate counsel. Bracketed text keeps the launch
 * checklist blocked until replaced.
 */
const REVIEW =
  "> DRAFT — requires review by the supervising Michigan broker and qualified Michigan real estate counsel before launch.";

export const LEGAL_DOCS: { slug: string; title: string; summary: string; body: string; sort: number }[] = [
  {
    slug: "agency-disclosure",
    title: "Michigan Disclosure Regarding Real Estate Agency Relationships",
    summary: "How agency relationships work in Michigan (MCL 339.2517) and when the written disclosure is provided.",
    sort: 1,
    body: `${REVIEW}

## Why this disclosure matters
Michigan law (MCL 339.2517) requires a real estate licensee to provide a written disclosure regarding real estate agency relationships to a potential buyer or seller **before** that person discloses any confidential information specific to their transaction. The disclosure must substantially conform to the statutory form.

**This web page is an informational resource only. It is not the written agency disclosure required by law and does not create an agency relationship.** Medousa Developers Realty will provide the official written disclosure for your review and signature at the legally required stage.

## Types of agency relationships
The statutory disclosure describes the following relationships. A summary is provided here for convenience; the official form governs.

### Seller's Agent
A seller's agent works under a listing agreement with the seller and acts on the seller's behalf.

### Seller's Agent – Limited Service Agreement
A seller's agent operating under a limited service agreement provides only the services specified in that written agreement.

### Buyer's Agent
A buyer's agent works under a written agreement with the buyer and acts on the buyer's behalf.

### Buyer's Agent – Limited Service Agreement
A buyer's agent operating under a limited service agreement provides only the services specified in that written agreement.

### Dual Agent
A dual agent represents both the buyer and the seller in the same transaction. **Dual agency is never assumed or selected automatically.** It is permitted only with the informed written consent of both parties, documented on the appropriate signed forms outside of this website.

### None of the Above
A licensee may work with a party without representing that party as an agent, as described in the statutory form.

## Affiliated licensees
[Insert the statutory affiliated-licensee disclosure language after legal review.]

## Official form
[Insert or upload the official statutory form text after legal review.] A downloadable copy is provided below when available.

## Documenting informed consent
Where informed written consent is required (for example, for dual agency), Medousa Developers Realty documents that consent on signed written forms retained in the transaction file. A checkbox on this website is not a substitute for the legally required written disclosure or consent.`,
  },
  {
    slug: "seller-disclosure",
    title: "Michigan Seller's Disclosure Statement",
    summary: "Information about the Seller Disclosure Act (MCL 565.951–565.966) and the official form.",
    sort: 2,
    body: `${REVIEW}

## Overview
Michigan's Seller Disclosure Act (MCL 565.951–565.966) requires sellers of certain residential property to provide a written Seller's Disclosure Statement to prospective buyers. The form is prescribed by statute (MCL 565.957).

## The seller completes the disclosure
**The seller is responsible for completing the Seller's Disclosure Statement** based on the seller's own knowledge of the property. Medousa Developers Realty does not complete, populate or alter seller condition disclosures, and this website never generates condition information about a property.

## Official form
Use only the official statutory form. [Upload the official Seller's Disclosure Statement after legal review.] A downloadable copy is provided below when available.

## Questions
Buyers and sellers should consult a Michigan attorney regarding their specific disclosure obligations and rights.`,
  },
  {
    slug: "fair-housing",
    title: "Fair Housing & Equal Housing Opportunity",
    summary: "Our commitment to fair housing and equal opportunity.",
    sort: 3,
    body: `${REVIEW}

Medousa Developers Realty is committed to compliance with all federal, state and local fair housing laws, including the federal Fair Housing Act and the Michigan Elliott-Larsen Civil Rights Act.

We do not discriminate on the basis of any characteristic protected by federal, state or local law, including race, color, religion, national origin, sex (including sexual orientation and gender identity), familial status, disability, age, height, weight, marital status or any other protected class.

## Equal Housing Opportunity
We are pledged to the letter and spirit of U.S. policy for the achievement of equal housing opportunity throughout the nation. We encourage and support an affirmative advertising and marketing program in which there are no barriers to obtaining housing because of any protected characteristic.

If you believe you have experienced housing discrimination, you may contact the U.S. Department of Housing and Urban Development (HUD) or the Michigan Department of Civil Rights.`,
  },
  {
    slug: "privacy",
    title: "Privacy Policy",
    summary: "What information we collect through this website and how it is used.",
    sort: 4,
    body: `${REVIEW}

## Information we collect
When you submit a form on this website (showing requests, seller inquiries, contact or consultation requests) we collect the information you provide, such as your name, email address, phone number, property address, preferred times and comments. We also record the date and time of your submission and a one-way hashed version of your IP address for spam and abuse prevention.

## How we use it
We use your information to respond to your inquiry, arrange property showings, provide real estate services you request, and maintain records required for our business. Inquiries are delivered by email to our team.

## Sharing
We do not sell your personal information. We share it only with service providers who help us operate the website (such as our hosting, database and email delivery providers), as required by law, or with your consent.

## Saved favorites
Properties you mark as favorites are stored only in your own browser and are not sent to us.

## Retention and your choices
You may ask us to access, correct or delete the personal information you submitted by contacting info@medousadevelopers.com.

[Insert effective date and any additional terms after legal review.]`,
  },
  {
    slug: "terms",
    title: "Terms of Use",
    summary: "Terms that govern use of this website.",
    sort: 5,
    body: `${REVIEW}

By using this website you agree to these terms. The website is provided for general informational purposes about real estate available through Medousa Developers Realty.

## No guarantee of information
Property information is believed to be reliable but is not guaranteed and should be independently verified. See our Listing Information Accuracy notice.

## No professional advice
Nothing on this website is legal, tax, financial or appraisal advice. Consult appropriate professionals.

## Requests are not appointments
A showing request submitted through this website is a request only. It is not a confirmed appointment until our team confirms it with you.

## Acceptable use
You may not misuse the website, attempt to gain unauthorized access, scrape it at scale, or submit false information.

[Insert governing law, limitation of liability and effective date after legal review.]`,
  },
  {
    slug: "accessibility",
    title: "Accessibility",
    summary: "Our commitment to an accessible website.",
    sort: 6,
    body: `${REVIEW}

Medousa Developers Realty wants everyone to be able to use this website. We design to the Web Content Accessibility Guidelines (WCAG) 2.1 Level AA, including keyboard navigation, descriptive image text, sufficient color contrast and labeled form fields.

If you have difficulty using any part of this website, please contact us at info@medousadevelopers.com and we will provide the information you need in another way.`,
  },
  {
    slug: "listing-accuracy",
    title: "Listing Information Accuracy & Property Availability",
    summary: "Listing data is believed reliable but must be independently verified; availability can change.",
    sort: 7,
    body: `${REVIEW}

## Accuracy
Property information on this website — including prices, square footage, lot size, room counts, taxes, features and photographs — is believed to be reliable but is **not guaranteed** and should be **independently verified** by prospective buyers. Square footage and lot dimensions are approximate.

## Availability
Listings may be sold, placed under contract, withdrawn, or changed in price at any time without notice. A property appearing on this website does not guarantee that it is available.

## Missing information
Where information has not been provided by the source, it is shown as "Not provided". We do not estimate or invent missing property details.`,
  },
  {
    slug: "third-party",
    title: "Third-Party Services Disclaimer",
    summary: "About links and services provided by third parties.",
    sort: 8,
    body: `${REVIEW}

This website may link to or use services provided by third parties (for example maps, image hosting, email delivery, mortgage calculators or lender information). Medousa Developers Realty does not control and is not responsible for the content, accuracy, availability or privacy practices of third-party services. Use of third-party services is at your own discretion and subject to their terms.`,
  },
  {
    slug: "copyright",
    title: "Copyright & Intellectual Property",
    summary: "Ownership of content on this website.",
    sort: 9,
    body: `${REVIEW}

The Medousa Developers name and logo, website design, text and original content are the property of Medousa Developers Realty or its licensors and are protected by copyright and trademark law. Property photographs may be owned by third parties and are used with permission.

You may view and share listing pages for personal, non-commercial purposes. Any other reproduction requires written permission.

To report content you believe infringes your copyright, contact info@medousadevelopers.com.`,
  },
];
