// Runs headless when Android asks the widget to draw: added, the 30-minute update, resized, or a tap on "next".
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { deadlinesWidget } from './deadlines-widget';
import { WIDGET_NAME, nextPage } from './model';
import { forgetWidget, setPage, widgetView } from './storage';

export async function widgetTaskHandler({ widgetInfo, widgetAction, clickAction, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetInfo.widgetName !== WIDGET_NAME) return;
  if (widgetAction === 'WIDGET_DELETED') { await forgetWidget(widgetInfo.widgetId); return; }
  let view = await widgetView(widgetInfo.widgetId);
  if (widgetAction === 'WIDGET_CLICK' && clickAction === 'NEXT' && view.kind === 'cards') {
    const page = nextPage(view.page, view.cards.length);
    await setPage(widgetInfo.widgetId, page);
    view = { ...view, page };
  }
  renderWidget(deadlinesWidget(view));
}
