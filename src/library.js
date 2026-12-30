import { parseBoard } from './check.js'
import uno from './uno.json'
import unoPic from './uno-thumb.jpg'
import pi4 from './boards/pi4.txt'
import pi4Pic from './boards/pi4.jpg'
import pico from './boards/pico.txt'
import picoPic from './boards/pico.jpg'
import esp32 from './boards/esp32.txt'
import esp32Pic from './boards/esp32.jpg'
import l298n from './boards/l298n.txt'
import l298nPic from './boards/l298n.jpg'
import lm2596 from './boards/lm2596.txt'
import lm2596Pic from './boards/lm2596.jpg'

const commons = 'https://commons.wikimedia.org/wiki/File:'
// id: [data, picture, what it was drawn from]
export const LIBRARY = {
  uno: [uno, unoPic, [['photo by MakeMagazinDE', commons + 'Arduino_uno_r3.jpg'], ['Arduino’s schematic', 'https://docs.arduino.cc/resources/schematics/A000066-schematics.pdf'], ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0']]],
  pi4: [parseBoard(pi4), pi4Pic, [['official drawing', 'https://datasheets.raspberrypi.com/rpi4/raspberry-pi-4-mechanical-drawing.pdf'], ['schematic', 'https://datasheets.raspberrypi.com/rpi4/raspberry-pi-4-reduced-schematics.pdf']]],
  pico: [parseBoard(pico), picoPic, [['reference photo', commons + 'Raspberry_Pi_Pico_top_and_bottom.jpg'], ['pinout', 'https://pico.pinout.xyz/']]],
  esp32: [parseBoard(esp32), esp32Pic, [['Espressif’s guide', 'https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html'], ['schematic', 'https://dl.espressif.com/dl/schematics/esp32_devkitc_v4-sch.pdf']]],
  l298n: [parseBoard(l298n), l298nPic, [['reference photo', commons + 'M%C3%B3dulo_Driver_de_Motor_Ponte_H_L298N_(Vista_Superior).png']]],
  lm2596: [parseBoard(lm2596), lm2596Pic, [['reference photo', commons + 'LM2596_buck_converter_module,_MP1584_buck_converter_module,_and_SDB628_boost_converter_module.jpg'], ['TI’s chip page', 'https://www.ti.com/product/LM2596']]],
}
