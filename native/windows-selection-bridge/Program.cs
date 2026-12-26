using System.IO;
using System.Runtime.InteropServices;
using System.Security;
using System.Text.Json;
using System.Threading;
using System.Windows;
using System.Windows.Automation;
using Microsoft.Win32;

internal static class Program
{
    private static readonly object OutputLock = new();
    private static readonly object SelectionLock = new();
    private static AutomationElement? _lastSelectionElement;

    [STAThread]
    private static void Main()
    {
        PublishMachineGuid();

        var root = AutomationElement.RootElement;
        Automation.AddAutomationEventHandler(
            TextPattern.TextSelectionChangedEvent,
            root,
            TreeScope.Descendants,
            OnTextSelectionChanged);
        Automation.AddAutomationFocusChangedEventHandler(OnFocusChanged);

        try
        {
            RefreshFocusedSelection();

            string? line;
            while ((line = Console.ReadLine()) is not null)
            {
                HandleCommand(line);
            }
        }
        finally
        {
            Automation.RemoveAutomationEventHandler(
                TextPattern.TextSelectionChangedEvent,
                root,
                OnTextSelectionChanged);
            Automation.RemoveAutomationFocusChangedEventHandler(OnFocusChanged);
        }
    }

    private static void PublishMachineGuid()
    {
        string? value;
        try
        {
            using var key = Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Cryptography");
            value = key?.GetValue("MachineGuid") as string;
        }
        catch (Exception exception) when (
            exception is IOException or UnauthorizedAccessException or SecurityException)
        {
            Publish(new { type = "bridgeError", code = "MACHINE_GUID_UNAVAILABLE" });
            return;
        }

        if (Guid.TryParse(value, out var machineGuid))
        {
            Publish(new { type = "machineGuid", value = machineGuid.ToString("D") });
            return;
        }

        Publish(new { type = "bridgeError", code = "MACHINE_GUID_UNAVAILABLE" });
    }

    private static void RefreshFocusedSelection()
    {
        try
        {
            var focusedElement = AutomationElement.FocusedElement;
            if (focusedElement is not null)
            {
                PublishSelectionBounds(focusedElement);
            }
        }
        catch (Exception exception) when (IsAutomationException(exception))
        {
            PublishEmptySelectionBounds();
        }
    }

    private static void OnTextSelectionChanged(object sender, AutomationEventArgs eventArgs)
    {
        if (sender is AutomationElement element)
        {
            PublishSelectionBounds(element);
        }
    }

    private static void OnFocusChanged(object sender, AutomationFocusChangedEventArgs eventArgs)
    {
        try
        {
            var focusedElement = AutomationElement.FocusedElement;
            if (
                focusedElement is not null &&
                focusedElement.TryGetCurrentPattern(TextPattern.Pattern, out _)
            )
            {
                PublishSelectionBounds(focusedElement);
            }
        }
        catch (Exception exception) when (IsAutomationException(exception))
        {
            PublishEmptySelectionBounds();
        }
    }

    private static void PublishSelectionBounds(AutomationElement element)
    {
        lock (SelectionLock)
        {
            _lastSelectionElement = element;
        }

        try
        {
            var bounds = GetSelectionBounds(element);
            Publish(new { type = "selectionBounds", bounds });
        }
        catch (Exception exception) when (IsAutomationException(exception))
        {
            PublishEmptySelectionBounds();
        }
    }

    private static List<object> GetSelectionBounds(AutomationElement element)
    {
        var textPattern = (TextPattern)element.GetCurrentPattern(TextPattern.Pattern);
        var bounds = new List<object>();

        foreach (var range in textPattern.GetSelection())
        {
            var rectangles = range.GetBoundingRectangles();
            foreach (var rectangle in rectangles)
            {
                var x = rectangle.X;
                var y = rectangle.Y;
                var width = rectangle.Width;
                var height = rectangle.Height;

                if (double.IsFinite(x) && double.IsFinite(y) &&
                    double.IsFinite(width) && double.IsFinite(height) &&
                    width > 0 && height > 0)
                {
                    bounds.Add(new { x, y, width, height });
                }
            }
        }

        return bounds;
    }

    private static void PublishEmptySelectionBounds()
    {
        lock (SelectionLock)
        {
            _lastSelectionElement = null;
        }

        Publish(new { type = "selectionBounds", bounds = Array.Empty<object>() });
    }

    private static void HandleCommand(string line)
    {
        try
        {
            using var document = JsonDocument.Parse(line);
            var root = document.RootElement;
            if (root.ValueKind != JsonValueKind.Object ||
                !root.TryGetProperty("type", out var typeElement) ||
                typeElement.ValueKind != JsonValueKind.String)
            {
                PublishCommandError(null, "INVALID_COMMAND");
                return;
            }

            var requestId = root.TryGetProperty("requestId", out var requestIdElement) &&
                            requestIdElement.ValueKind == JsonValueKind.String
                ? requestIdElement.GetString()
                : null;

            if (typeElement.GetString() == "readSelection")
            {
                ReadSelection(requestId);
                return;
            }

            if (typeElement.GetString() == "copySelection")
            {
                CopySelection(requestId);
                return;
            }

            PublishCommandError(requestId, "UNSUPPORTED_COMMAND");
        }
        catch (JsonException)
        {
            PublishCommandError(null, "INVALID_COMMAND");
        }
    }

    private static void ReadSelection(string? requestId)
    {
        AutomationElement? element;
        lock (SelectionLock)
        {
            element = _lastSelectionElement;
        }

        if (element is null)
        {
            Publish(new { type = "selectionText", requestId, error = "NO_SELECTION" });
            return;
        }

        try
        {
            var textPattern = (TextPattern)element.GetCurrentPattern(TextPattern.Pattern);
            var selection = textPattern.GetSelection();
            var text = string.Join(
                Environment.NewLine,
                selection.Select(range => range.GetText(20_001)));

            if (string.IsNullOrWhiteSpace(text))
            {
                Publish(new { type = "selectionText", requestId, error = "NO_SELECTION" });
                return;
            }

            Publish(new { type = "selectionText", requestId, text });
        }
        catch (Exception exception) when (IsAutomationException(exception))
        {
            Publish(new { type = "selectionText", requestId, error = "SELECTION_UNAVAILABLE" });
        }
    }

    private static void CopySelection(string? requestId)
    {
        try
        {
            Thread.Sleep(100);
            Clipboard.Clear();
            var clipboardSequence = GetClipboardSequenceNumber();
            var inputs = new[]
            {
                CreateKeyboardInput(0x11, false),
                CreateKeyboardInput(0x43, false),
                CreateKeyboardInput(0x43, true),
                CreateKeyboardInput(0x11, true),
            };

            if (SendInput((uint)inputs.Length, inputs, Marshal.SizeOf<Input>()) != (uint)inputs.Length)
            {
                Publish(new { type = "selectionText", requestId, error = "COPY_UNAVAILABLE" });
                return;
            }

            var deadline = Environment.TickCount64 + 1_000;
            while (Environment.TickCount64 < deadline)
            {
                if (GetClipboardSequenceNumber() != clipboardSequence && Clipboard.ContainsText())
                {
                    var text = Clipboard.GetText();
                    if (!string.IsNullOrWhiteSpace(text) && text.Length <= 20_000)
                    {
                        Publish(new { type = "selectionText", requestId, text });
                        return;
                    }
                }

                Thread.Sleep(25);
            }

            Publish(new { type = "selectionText", requestId, error = "NO_SELECTION" });
        }
        catch (Exception exception) when (
            exception is ExternalException or InvalidOperationException)
        {
            Publish(new { type = "selectionText", requestId, error = "COPY_UNAVAILABLE" });
        }
    }

    private static Input CreateKeyboardInput(ushort virtualKey, bool keyUp) =>
        new()
        {
            Type = 1,
            Data = new InputUnion
            {
                Keyboard = new KeyboardInput
                {
                    VirtualKey = virtualKey,
                    Flags = keyUp ? 0x0002u : 0u,
                },
            },
        };

    private static bool IsAutomationException(Exception exception) =>
        exception is ElementNotAvailableException or InvalidOperationException or COMException;

    private static void PublishCommandError(string? requestId, string code) =>
        Publish(new { type = "bridgeError", requestId, code });

    private static void Publish(object message)
    {
        lock (OutputLock)
        {
            Console.Out.WriteLine(JsonSerializer.Serialize(message));
            Console.Out.Flush();
        }
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct Input
    {
        public uint Type;
        public InputUnion Data;
    }

    [StructLayout(LayoutKind.Explicit)]
    private struct InputUnion
    {
        [FieldOffset(0)]
        public KeyboardInput Keyboard;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct KeyboardInput
    {
        public ushort VirtualKey;
        public ushort ScanCode;
        public uint Flags;
        public uint Time;
        public UIntPtr ExtraInfo;
    }

    [DllImport("user32.dll", SetLastError = true)]
    private static extern uint SendInput(uint count, Input[] inputs, int inputSize);

    [DllImport("user32.dll")]
    private static extern uint GetClipboardSequenceNumber();
}
