import { LAST_TURN } from '../game/collapse.ts'
import { COLLAPSE_EVERY, COLLAPSE_FIRST_TURN, DIRECT_DAMAGE, SPLASH_MAX } from '../game/constants.ts'
import { ITEMS } from '../game/items.ts'
import { ItemIcon } from '../ui/PixelArt.tsx'
import { PixelButton } from '../ui/PixelButton.tsx'

export function HowToScreen({ onBack }: { onBack: () => void }) {
  return (
    <div className="screen backdrop">
      <header className="screen-head">
        <div>
          <h1 className="outlined">조작법</h1>
          <p>PC 전용 게임이에요. 키보드만 있으면 돼요.</p>
        </div>
      </header>

      <div className="howto">
        <div className="howto-column">
          <section className="placard" aria-labelledby="howto-keys">
            <h2 id="howto-keys">조작</h2>
            <dl>
              <dt>
                <span className="kbd">←</span> <span className="kbd">→</span>
              </dt>
              <dd>걷기. 한 턴에 조금만 움직일 수 있어요.</dd>
              <dt>
                <span className="kbd">↑</span> <span className="kbd">↓</span>
              </dt>
              <dd>던지는 각도 바꾸기. 꾹 누르면 빠르게 바뀌어요.</dd>
              <dt>
                <span className="kbd">스페이스</span>
              </dt>
              <dd>누르고 있으면 힘이 모이고, 떼는 순간 던져요.</dd>
              <dt>
                <span className="kbd">Esc</span>
              </dt>
              <dd>잠깐 멈추기, 그만하기</dd>
              <dt>
                <span className="kbd">M</span>
              </dt>
              <dd>소리 켜기와 끄기</dd>
            </dl>
          </section>

          <section className="placard" aria-labelledby="howto-items">
            <h2 id="howto-items">
              아이템 <small>한 판에 한 번씩, 한 턴에 하나만</small>
            </h2>
            <dl>
              {ITEMS.map((item) => (
                <div key={item.id} className="howto-item">
                  <dt>
                    <span className="kbd">{item.key}</span> <ItemIcon id={item.id} /> {item.name}
                  </dt>
                  <dd>{item.desc}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <section className="placard" aria-labelledby="howto-rules">
          <h2 id="howto-rules">규칙</h2>
          <dl>
            <dt>바람</dt>
            <dd>턴마다 방향과 세기가 바뀌어요. 위쪽 바람 칸과 구름 흐름을 보세요.</dd>
            <dt>맞히기</dt>
            <dd>
              음식이 정상에게 바로 맞으면 {DIRECT_DAMAGE}, 가까이 떨어지면 최대 {SPLASH_MAX}만큼 체력이 줄어요.
            </dd>
            <dt>땅</dt>
            <dd>음식이 떨어진 자리는 파여요. 발밑이 파이면 아래로 떨어져요.</dd>
            <dt>섬 붕괴</dt>
            <dd>
              {COLLAPSE_FIRST_TURN}번째 턴부터 {COLLAPSE_EVERY}턴마다 섬 양 끝이 한 줄씩 무너지고, {LAST_TURN}번째 턴이 끝나면 모두 사라져요.
              빗금 친 땅에서는 섬 안쪽으로 피하세요.
            </dd>
            <dt>바다</dt>
            <dd>바다에 빠지면 그대로 져요. 둘이 함께 빠지면 체력이 더 많이 남은 쪽이 이겨요.</dd>
            <dt>시간</dt>
            <dd>시간이 다 되면 차례가 넘어가요. 힘을 모으던 중이면 그대로 던져요.</dd>
          </dl>
        </section>
      </div>

      <footer className="screen-foot">
        <PixelButton onClick={onBack} autoFocus>
          처음으로
        </PixelButton>
      </footer>
    </div>
  )
}
