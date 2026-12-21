// From ../ambulance/src/ui/settings.ts and ../sylhet/src/ui/options.ts
import { label, options, labels, type Option, actionNames } from './options'
import { card, big, wrap } from './screens'
import { button } from './hud'
import { body, title } from './parts.js'
export function settings(remap = '') {
  card(
    big('Settings') +
      wrap(
        button('back', 'Done', 'mustard') +
          button(remap ? 'settings' : 'remap', remap ? 'Options' : 'Controls') +
          button('credits', 'Credits'),
      ) +
      (!remap
        ? wrap(
            (Object.keys(options) as Option[])
              .map((k) => button('opt-' + k, labels[k] + ' · ' + (options[k] ? 'On' : 'Off')))
              .join(''),
          )
        : body(
            remap === 'list'
              ? 'Choose an action to change its key.'
              : 'Press a key for ' + actionNames[remap],
          ) +
          wrap(
            Object.entries(actionNames)
              .map(([k, v]) =>
                button(
                  'bind-' + (k === ' ' ? 'space' : k),
                  v + ' · ' + label(k),
                  remap === k ? 'mint' : 'ink',
                ),
              )
              .join(''),
          )),
  )
}
export function credits(quiet: boolean) {
  card(
    big('Madhumas') +
      title('A game by Tanzir Rahman') +
      body(
        'Roads, rails, rivers, borders and land use © OpenStreetMap contributors and Overture Maps Foundation under the Open Database Licence. <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · <a href="https://overturemaps.org" target="_blank" rel="noopener">Overture Maps</a>',
      ) +
      body(
        'Surface water from EC JRC/Google. Pekel et al., High-resolution mapping of global surface water and its long-term changes, Nature 540, 2016.',
      ) +
      body(
        'Land cover © ESA WorldCover project 2021. Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium, CC BY 4.0.',
      ) +
      body(
        'Elevation from Mapzen terrain tiles using SRTM, GMTED2010 and ETOPO1. <a target="_blank" rel="noopener" href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Full attribution</a>',
      ) +
      body(
        'Jersey 10 and 15 by Sarah Cadigan-Fried, Anek Bangla by Ek Type, SIL Open Font License. Pixelarticons by Gerrit Halfmann and Three.js under MIT. Other icons drawn for this game.',
      ) +
      body('Four scores adapted from Two Leaves. Music and synthesized effects are CC0 1.0.') +
      body(
        'The map follows real places. Sizes, distances and borders are simplified. Please use a real map for navigation.',
      ) +
      body(
        'The calendar follows Rajshahi’s 2026 mango dates. Prices, train fares and courier fees are adapted from 2024–2026 reports. The train timetable and export checklist are game rules.',
      ) +
      body(
        (quiet ? '' : 'Night visitors are fictional. ') +
          'Aratdars, people and firms in jobs are invented. Dhalta means extra kilos counted in a maund. The practice has been ruled against. The kg desk imagines a market that consistently uses 40 kg.',
      ) +
      button('settings', 'Back', 'mustard'),
  )
}
