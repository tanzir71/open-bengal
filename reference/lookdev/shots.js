// Scene scripts, one for each screen that shows the world. at() picks a real spot on the road network.
// cars: [model, metres along the road from the spot, lane (1 outer, 2 inner, minus is oncoming), options]
// front: 1 puts our left on the far side of the road, so shop fronts face the camera.
// side: [model, metres along, metres from the middle of the road (+ is our left), turn in degrees, scale]
const people = (list) => list.map(([k, a, o, t = 0]) => [k, a, o, t, 1.12]);
const hawk = ['boy', 'man_lungi'];
export const SHOTS = {
  highway: { mood: 'day', at: (R) => R.at('cumilla', 1400, 0, 'daudkandi'), view: 62, cells: 250, fog: [120, 230],
    cars: [['bus_red', 0, 2], ['truck', 27, 1], ['bus', -38, 1], ['cng', 10, 1, { off: -1.4 }], ['suv_white', -20, 2], ['truck', -6, -1], ['bus_blue', 30, -2], ['motorbike', 44, 2], ['car_silver', -40, -2], ['leguna', 58, -1], ['rickshaw', 22, -1, { off: 2 }]],
    side: [['tea_stall', -20, 17, 0, 1.15], ['milestone', 12, 13.4, 90, 1.5], ...people([['man_lungi', -16, 14.6, 40], ['man_shirt', -23, 14.4, -30], ['woman_sari', 30, 13.6, 90], ['boy', 32, 13.8, 70]])] },
  padma: { mood: 'day', at: (R) => R.at('mawa', 330, 0, 'bhanga'), view: 84, cells: 300, pan: [4, 6], fog: [150, 280], amp: .07, water_ok: 1,
    cars: [['bus_red', 6, 2], ['truck', 44, 1], ['suv_white', -26, 2], ['bus_blue', -8, -2], ['truck', -52, 1], ['motorbike', 24, 1], ['car_black', 58, -1], ['bus', 76, -2]],
    boats: [{ k: 'engine_nouka', x: 34, z: 22, ry: 205, wake: [8, 26, 6], crew: [{ at: 'seat', sit: 1, hat: 'hat_gamcha' }] }, { k: 'passenger_launch', x: -56, z: -30, ry: 210, scale: 1.35, wake: [18, 60, 10] }, { k: 'bulkhead', x: 60, z: -14, ry: 25, scale: 1.25, wake: [13, 44, 15] }, { k: 'dingi', x: 10, z: 46, ry: 80, crew: [{ at: 'seat', hat: 'hat_mathal' }] }] },
  night: { mood: 'night', at: (R) => R.at('shaistaganj', 1500, 0, 'ashuganj'), view: 50, cells: 220, fog: [70, 150],
    cars: [['truck', 0, 1], ['truck', 46, 1], ['bus', 24, -1], ['truck', -44, -1], ['cng', -24, 1, { off: -1 }]],
    side: [['milestone', 9, 9, 90, 1.5], ['tea_stall', -22, 13, 0, 1.15], ...people([['man_lungi', -18, 10.6, 40], ['man_old', -25, 10.4, -20]])] },
  terminal: { mood: 'dawn', front: 1, at: (R) => R.at('mohakhali', 120, 0, 'abdullahpur'), view: 52, cells: 200, fog: [90, 170], clear: [[0, 0, 60]],
    cars: [['bus_green', -14, 1, { off: -3.6 }], ['bus_red', 0, 1, { off: -3.6 }], ['bus_blue', 14, 1, { off: -3.6 }], ['bus', 30, 1], ['cng', -30, 1], ['truck', -22, -1], ['double_decker', 12, -2], ['car_white', 34, -1], ['rickshaw', -2, -1, { off: 3 }]],
    side: [['shop_row', -14, 24, 0, 1.1], ['shop_row', 2, 24, 0, 1.1], ['shop_row', 18, 24, 0, 1.1], ['tea_stall', 32, 19, 0, 1.15], ['coconut_cart', -26, 17, 0, 1.1], ...people([['man_shirt', -8, 16.4, 180], ['woman_sari', -6, 17.2, 160], ['boy', -5, 16.2, 200], ['man_lungi', 6, 16.6, 120], ['man_old', 8, 17.6, 240], ['woman_hijab', 9.4, 16.4, 180], ['girl_school', 20, 16.4, 90], ['helper', 5.4, 14.8, 200], ['worker', 22, 18, 10], ['man_shirt', -20, 16, 90]])] },
  teabreak: { mood: 'night', front: 1, at: (R) => R.at('chauddagram', 420, 0, 'feni'), view: 46, cells: 190, fog: [80, 150], clear: [[0, 0, 46]],
    cars: [['bus_red', -2, 1, { off: -4.4 }], ['bus', 13, 1, { off: -4.4 }], ['truck', -30, 1], ['truck', 20, -1], ['bus_blue', -20, -2]],
    side: [['shop_row', -8, 25, 0, 1.15], ['shop_row', 8, 25, 0, 1.15], ['tea_stall', -20, 20, 0, 1.2], ['tea_stall', 21, 20, 0, 1.2], ...people([['man_shirt', -18, 17.4, 30], ['man_lungi', -22, 17.6, -20], ['woman_sari2', -4, 18.6, 180], ['man_old', 2, 19.4, 160], ['boy', 4, 18, 220], ['helper', 5, 15.6, 180], ['driver_m', 19, 17.6, 20], ['worker', 23.4, 17.4, -30], ['woman_hijab', -6, 18.2, 190]])],
    extra: async ({ THREE, scene, S, pools }) => pools([[-8, 21], [8, 21], [-20, 18], [21, 18]]) },
  ghat: { mood: 'dawn', at: (R) => R.at('paturia', 60, 0, 'manikganj'), view: 74, cells: 260, pan: [-10, 14], fog: [130, 240], amp: .06, water_ok: 1, clear: [[0, 0, 40]], dense: 0,
    cars: [['bus_red', -6, 1], ['truck', 12, 1], ['truck', 24, 1], ['bus', 38, 1], ['cng', 2, -1]],
    side: [['tea_stall', 8, 15, 0, 1.15], ['tea_stall', 18, 15, 0, 1.15], ...people([['man_lungi', -2, 11.6, 90], ['majhi', -22, 4, 90], ['woman_sari', 4, 12, 200], ['boy', 12, 12, 90]])], shore: [['k_type_ferry', 26, 0, 1.35], ['engine_nouka', 16, 26, 1], ['dingi', 13, 36, 1], ['engine_nouka', 18, -24, 1]] },
  border: { mood: 'day', at: (R) => R.at('benapole', 70, 0, 'petrapole'), view: 50, cells: 200, fog: [90, 180], clear: [[0, 0, 30]],
    cars: [['bus_green', -10, 1], ['truck', 24, 1], ['truck', 36, 1], ['cng', -24, 1], ['truck', -20, -1], ['rickshaw', 8, -1]],
    side: [['border_post', 2, 14, 0, 1.1], ['barrier', 1, 4.6, 0, 1.2], ['barrier', 1, 1.6, 0, 1.2], ['tea_stall', -20, 13, 0, 1.15], ...people([['traffic_officer', 0, 8.2, 270], ['man_shirt', -6, 9.2, 90], ['woman_hijab', -7.6, 9.4, 90], ['man_old', -9, 9, 90], ['porter', 10, 9.4, 120]])] },
  hills: { mood: 'day', at: (R) => R.at('ghagra', 420, 0, 'rangamati'), view: 60, cells: 230, fog: [110, 210],
    cars: [['truck', 0, 1], ['hill_bus', 30, -1], ['cng', -24, 1], ['hill_jeep', 54, 1]],
    side: [['milestone', 8, 9, 90, 1.5], ['jar_stall', -12, 12, 0, 1.1], ...people([['hill_woman', -9, 9.8, 60], ['hill_man', -14, 9.6, -30]])] },
};
